import { Injectable, Logger, PayloadTooLargeException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { SAVED_RESUME_MAX_BYTES, type SavedResume } from '@bluerise/shared-types';
import { Repository } from 'typeorm';
import type { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';

import { SavedResumeRow } from './saved-resume.entity';

const LABEL_MAX = 120;

@Injectable()
export class ResumesService {
  private readonly logger = new Logger(ResumesService.name);

  constructor(
    @InjectRepository(SavedResumeRow)
    private readonly rows: Repository<SavedResumeRow>,
  ) {}

  async find(userId: string): Promise<SavedResume | null> {
    const row = await this.rows.findOne({ where: { userId } });
    return row ? { resume: row.data, updatedAt: row.updatedAt.toISOString() } : null;
  }

  async save(userId: string, resume: Record<string, unknown>): Promise<SavedResume> {
    if (Buffer.byteLength(JSON.stringify(resume), 'utf8') > SAVED_RESUME_MAX_BYTES) {
      throw new PayloadTooLargeException(
        'This resume is too long to save. Please shorten some sections.',
      );
    }
    const updatedAt = new Date();
    await this.rows.upsert(
      {
        userId,
        // TypeORM's partial-entity type cannot describe an open JSON object.
        data: resume as QueryDeepPartialEntity<Record<string, unknown>>,
        category: label(resume['category']),
        positionType: label(resume['positionType']),
        updatedAt,
      },
      { conflictPaths: ['userId'] },
    );
    // Never log the resume itself: it holds names, contact details and work history.
    this.logger.log('Saved resume stored');
    return { resume, updatedAt: updatedAt.toISOString() };
  }

  async remove(userId: string): Promise<void> {
    await this.rows.delete({ userId });
  }
}

function label(value: unknown): string | null {
  return typeof value === 'string' && value.trim()
    ? value.trim().slice(0, LABEL_MAX)
    : null;
}
