import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  PayloadTooLargeException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  RESUME_PHOTO_MAX_BYTES,
  SAVED_RESUME_MAX_BYTES,
  type SavedResume,
  resumeCountryCode,
  resumeStateCode,
} from '@bluerise/shared-types';
import { Repository } from 'typeorm';
import type { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';

import {
  PhotoStorageService,
  type StoredPhoto,
  photoType,
} from './photo-storage.service';
import { SavedResumeRow } from './saved-resume.entity';

const LABEL_MAX = 120;

@Injectable()
export class ResumesService {
  private readonly logger = new Logger(ResumesService.name);

  constructor(
    @InjectRepository(SavedResumeRow)
    private readonly rows: Repository<SavedResumeRow>,
    private readonly photos: PhotoStorageService,
  ) {}

  async find(userId: string): Promise<SavedResume | null> {
    const row = await this.rows.findOne({ where: { userId } });
    return row ? toSaved(row) : null;
  }

  async save(userId: string, resume: Record<string, unknown>): Promise<SavedResume> {
    if (Buffer.byteLength(JSON.stringify(resume), 'utf8') > SAVED_RESUME_MAX_BYTES) {
      throw new PayloadTooLargeException(
        'This resume is too long to save. Please shorten some sections.',
      );
    }
    const updatedAt = new Date();
    // Leaves `photo_path` alone: the photo is saved through its own route.
    await this.rows.upsert(
      {
        userId,
        // TypeORM's partial-entity type cannot describe an open JSON object.
        data: resume as QueryDeepPartialEntity<Record<string, unknown>>,
        category: label(resume['category']),
        positionType: label(resume['positionType']),
        country: resumeCountryCode(resume),
        state: resumeStateCode(resume),
        updatedAt,
      },
      { conflictPaths: ['userId'] },
    );
    const row = await this.rows.findOne({ where: { userId } });
    // Never log the resume itself: it holds names, contact details and work history.
    this.logger.log('Saved resume stored');
    return { resume, updatedAt: updatedAt.toISOString(), hasPhoto: !!row?.photoPath };
  }

  /** Deletes the saved resume and its photo. */
  async remove(userId: string): Promise<void> {
    const row = await this.rows.findOne({ where: { userId } });
    if (row?.photoPath) {
      await this.photos.remove(row.photoPath);
    }
    await this.rows.delete({ userId });
  }

  /** Stores (or replaces) the photo of an already saved resume. */
  async savePhoto(userId: string, data: Buffer | undefined): Promise<void> {
    if (!data?.length) {
      throw new BadRequestException(['Please choose a photo.']);
    }
    if (data.length > RESUME_PHOTO_MAX_BYTES) {
      throw new PayloadTooLargeException(
        'That photo is too large to save. Use one under 2 MB.',
      );
    }
    const contentType = photoType(data);
    if (!contentType) {
      throw new BadRequestException(['The photo must be a JPG or PNG image.']);
    }
    const row = await this.rows.findOne({ where: { userId } });
    if (!row) {
      throw new ConflictException('Save your resume first, then the photo.');
    }
    const path = this.photos.pathFor(userId);
    await this.photos.put(path, { contentType, data });
    if (row.photoPath !== path) {
      await this.rows.update({ userId }, { photoPath: path });
    }
    this.logger.log('Resume photo stored');
  }

  async findPhoto(userId: string): Promise<StoredPhoto> {
    const row = await this.rows.findOne({ where: { userId } });
    const photo = row?.photoPath ? await this.photos.get(row.photoPath) : null;
    if (!photo) {
      throw new NotFoundException('No saved photo.');
    }
    return photo;
  }

  async removePhoto(userId: string): Promise<void> {
    const row = await this.rows.findOne({ where: { userId } });
    if (!row?.photoPath) return;
    await this.photos.remove(row.photoPath);
    await this.rows.update({ userId }, { photoPath: null });
  }
}

function toSaved(row: SavedResumeRow): SavedResume {
  return {
    resume: row.data,
    updatedAt: row.updatedAt.toISOString(),
    hasPhoto: !!row.photoPath,
  };
}

function label(value: unknown): string | null {
  return typeof value === 'string' && value.trim()
    ? value.trim().slice(0, LABEL_MAX)
    : null;
}
