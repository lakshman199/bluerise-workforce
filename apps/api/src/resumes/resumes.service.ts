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
  type EmployerSharedResume,
  RESUME_PHOTO_MAX_BYTES,
  SAVED_RESUME_MAX_BYTES,
  type SavedResume,
  resumeCountryCode,
  resumeStateCode,
} from '@bluerise/shared-types';
import { IsNull, Repository } from 'typeorm';
import type { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';

import type { AuthUser } from '../auth/supabase-auth.service';
import { EmployerUploadRow } from '../employers/employer-upload.entity';
import { EmployerRow } from '../employers/employer.entity';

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
    @InjectRepository(EmployerUploadRow)
    private readonly uploads: Repository<EmployerUploadRow>,
    @InjectRepository(EmployerRow)
    private readonly employers: Repository<EmployerRow>,
  ) {}

  async find(user: AuthUser): Promise<SavedResume | null> {
    await this.linkUploads(user);
    const row = await this.rows.findOne({ where: { userId: user.id } });
    return row ? toSaved(row) : null;
  }

  /**
   * The newest resume an employer uploaded with this person's verified email, for the
   * resume builder to start from. Null when there is none, or the email is not verified.
   */
  async fromEmployer(user: AuthUser): Promise<EmployerSharedResume | null> {
    const email = verifiedEmail(user);
    if (!email) return null;
    await this.linkUploads(user);
    const upload = await this.uploads.findOne({
      where: { email },
      order: { updatedAt: 'DESC' },
    });
    if (!upload) return null;
    const employer = await this.employers.findOne({ where: { id: upload.employerId } });
    return {
      company: employer?.companyName ?? '',
      uploadedAt: upload.updatedAt.toISOString(),
      text: upload.resumeText,
      parsed: upload.parsed,
    };
  }

  /**
   * Links employer uploads with this person's verified email to their account, so those
   * employers see the resume they save themselves. Supabase only confirms an email after
   * its owner typed in the code sent to it, so nobody can claim someone else's uploads.
   */
  private async linkUploads(user: AuthUser): Promise<void> {
    const email = verifiedEmail(user);
    if (!email) return;
    const { affected } = await this.uploads.update(
      { email, userId: IsNull() },
      // Keep `updated_at`: it is the date the employer uploaded the resume.
      { userId: user.id, updatedAt: () => '"updated_at"' },
    );
    if (affected)
      this.logger.log(`Linked ${affected} employer upload(s) to a job seeker`);
  }

  async save(user: AuthUser, resume: Record<string, unknown>): Promise<SavedResume> {
    const userId = user.id;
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
    await this.linkUploads(user);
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

/** The login email in lower case, only once Supabase has confirmed the person owns it. */
function verifiedEmail(user: AuthUser): string | null {
  const email = user.email?.trim().toLowerCase();
  return user.emailConfirmed && email ? email : null;
}

function label(value: unknown): string | null {
  return typeof value === 'string' && value.trim()
    ? value.trim().slice(0, LABEL_MAX)
    : null;
}
