import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  type AdminResumeDetail,
  type AdminResumeList,
  type AdminResumeSummary,
  type AdminStateCounts,
  NO_STATE,
  OUTSIDE_US,
} from '@bluerise/shared-types';
import { Repository } from 'typeorm';

import type { ListAdminResumesDto } from './dto/list-admin-resumes.dto';
import { PhotoStorageService, type StoredPhoto } from './photo-storage.service';
import { SavedResumeRow } from './saved-resume.entity';

const DEFAULT_LIMIT = 25;

/**
 * Read-only access to every saved resume, for BlueRise admins. Each view is logged with the
 * admin's and the resume's IDs only (never names or contact details).
 */
@Injectable()
export class AdminResumesService {
  private readonly logger = new Logger(AdminResumesService.name);

  constructor(
    @InjectRepository(SavedResumeRow)
    private readonly rows: Repository<SavedResumeRow>,
    private readonly photos: PhotoStorageService,
  ) {}

  async list(query: ListAdminResumesDto): Promise<AdminResumeList> {
    const qb = this.rows
      .createQueryBuilder('r')
      .orderBy('r.updatedAt', 'DESC')
      .skip(query.offset ?? 0)
      .take(query.limit ?? DEFAULT_LIMIT);
    if (query.category) {
      qb.andWhere('r.category = :category', { category: query.category });
    }
    if (query.state === NO_STATE) {
      qb.andWhere('r.state IS NULL');
    } else if (query.state) {
      qb.andWhere('r.state = :state', { state: query.state });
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

  /** How many saved resumes there are per state (optionally in one job category), for the map. */
  async stateCounts(category?: string): Promise<AdminStateCounts> {
    const qb = this.rows
      .createQueryBuilder('r')
      .select('r.state', 'state')
      .addSelect('COUNT(*)::int', 'count')
      .groupBy('r.state');
    if (category) qb.where('r.category = :category', { category });
    const raw = await qb.getRawMany<{ state: string | null; count: number }>();
    const counts: AdminStateCounts = { states: [], outsideUs: 0, noState: 0, total: 0 };
    for (const { state, count } of raw) {
      const n = Number(count);
      counts.total += n;
      if (state === null) counts.noState += n;
      else if (state === OUTSIDE_US) counts.outsideUs += n;
      else counts.states.push({ state, count: n });
    }
    counts.states.sort((a, b) => b.count - a.count || a.state.localeCompare(b.state));
    return counts;
  }

  async find(id: string, adminId: string): Promise<AdminResumeDetail> {
    const row = await this.rows.findOne({ where: { id } });
    if (!row) throw new NotFoundException('That resume does not exist.');
    this.logger.log(`Admin ${adminId} viewed resume ${id}`);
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

function toSummary(row: SavedResumeRow): AdminResumeSummary {
  const d = row.data;
  return {
    id: row.id,
    name: [text(d['first']), text(d['last'])].filter(Boolean).join(' '),
    email: text(d['email']),
    phone: text(d['phone']),
    title: text(d['title']),
    location: locationOf(d, row.state),
    state: row.state,
    category: row.category,
    positionType: row.positionType,
    videoLink: text(d['videoLink']),
    hasPhoto: !!row.photoPath,
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** "Jersey City, NJ"; resumes saved before City and State had one location text. */
function locationOf(d: Record<string, unknown>, state: string | null): string {
  const city = text(d['city']);
  const old = text(d['location']);
  if (!city && old) return old;
  const code = state && state !== OUTSIDE_US ? state : '';
  return [city, code].filter(Boolean).join(', ');
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/** Makes %, _ and \ in a search match themselves, not act as wildcards. */
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (c) => `\\${c}`);
}
