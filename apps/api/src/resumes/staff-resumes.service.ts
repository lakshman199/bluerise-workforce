import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type {
  StaffResumeDetail,
  StaffResumeList,
  StaffResumeSummary,
} from '@bluerise/shared-types';
import { Repository } from 'typeorm';

import type { ListStaffResumesDto } from './dto/list-staff-resumes.dto';
import { PhotoStorageService, type StoredPhoto } from './photo-storage.service';
import { SavedResumeRow } from './saved-resume.entity';

const DEFAULT_LIMIT = 25;

/**
 * Read-only access to every saved resume, for BlueRise staff. Each view is logged with the
 * staff member's and the resume's IDs only (never names or contact details).
 */
@Injectable()
export class StaffResumesService {
  private readonly logger = new Logger(StaffResumesService.name);

  constructor(
    @InjectRepository(SavedResumeRow)
    private readonly rows: Repository<SavedResumeRow>,
    private readonly photos: PhotoStorageService,
  ) {}

  async list(query: ListStaffResumesDto): Promise<StaffResumeList> {
    const qb = this.rows
      .createQueryBuilder('r')
      .orderBy('r.updatedAt', 'DESC')
      .skip(query.offset ?? 0)
      .take(query.limit ?? DEFAULT_LIMIT);
    if (query.category) {
      qb.andWhere('r.category = :category', { category: query.category });
    }
    if (query.q) {
      qb.andWhere(
        `(concat_ws(' ', r.data->>'first', r.data->>'last') ILIKE :q
          OR r.data->>'email' ILIKE :q
          OR r.data->>'title' ILIKE :q
          OR r.category ILIKE :q
          OR r.position_type ILIKE :q)`,
        { q: `%${escapeLike(query.q)}%` },
      );
    }
    const [rows, total] = await qb.getManyAndCount();
    return { items: rows.map(toSummary), total };
  }

  async find(id: string, staffId: string): Promise<StaffResumeDetail> {
    const row = await this.rows.findOne({ where: { id } });
    if (!row) throw new NotFoundException('That resume does not exist.');
    this.logger.log(`Staff ${staffId} viewed resume ${id}`);
    return {
      id: row.id,
      resume: row.data,
      updatedAt: row.updatedAt.toISOString(),
      hasPhoto: !!row.photoPath,
    };
  }

  async findPhoto(id: string): Promise<StoredPhoto> {
    const row = await this.rows.findOne({ where: { id } });
    const photo = row?.photoPath ? await this.photos.get(row.photoPath) : null;
    if (!photo) throw new NotFoundException('No saved photo.');
    return photo;
  }
}

function toSummary(row: SavedResumeRow): StaffResumeSummary {
  const d = row.data;
  return {
    id: row.id,
    name: [text(d['first']), text(d['last'])].filter(Boolean).join(' '),
    email: text(d['email']),
    phone: text(d['phone']),
    title: text(d['title']),
    category: row.category,
    positionType: row.positionType,
    videoLink: text(d['videoLink']),
    hasPhoto: !!row.photoPath,
    updatedAt: row.updatedAt.toISOString(),
  };
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/** Makes %, _ and \ in a search match themselves, not act as wildcards. */
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (c) => `\\${c}`);
}
