import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  ADMIN_CITY_MAX,
  type AdminCityCounts,
  type AdminCountryCounts,
  type AdminResumeDetail,
  type AdminResumeList,
  type AdminResumeSummary,
  type AdminStateCounts,
  NO_COUNTRY,
  NO_STATE,
  US_COUNTRY,
  countryName,
} from '@bluerise/shared-types';
import { Repository } from 'typeorm';

import type { ListAdminResumesDto } from './dto/list-admin-resumes.dto';
import { PhotoStorageService, type StoredPhoto } from './photo-storage.service';
import { SavedResumeRow } from './saved-resume.entity';

const DEFAULT_LIMIT = 25;

/**
 * Read-only access to every saved resume, for BlueRise admins and (list, detail and photo)
 * employers. Each view is logged with the viewer's and the resume's IDs only (never names
 * or contact details).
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
    if (query.country === NO_COUNTRY) {
      qb.andWhere('r.country IS NULL');
    } else if (query.country) {
      qb.andWhere('r.country = :country', { country: query.country });
    }
    if (query.state === NO_STATE) {
      qb.andWhere('r.state IS NULL');
    } else if (query.state) {
      qb.andWhere('r.state = :state', { state: query.state });
    }
    if (query.city) {
      qb.andWhere(`lower(btrim(r.data->>'city')) = lower(:city)`, { city: query.city });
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

  /** How many saved resumes there are per country (optionally in one job category). */
  async countryCounts(category?: string): Promise<AdminCountryCounts> {
    const qb = this.rows
      .createQueryBuilder('r')
      .select('r.country', 'country')
      .addSelect('COUNT(*)::int', 'count')
      .groupBy('r.country');
    if (category) qb.where('r.category = :category', { category });
    const raw = await qb.getRawMany<{ country: string | null; count: number }>();
    const counts: AdminCountryCounts = { countries: [], noCountry: 0, total: 0 };
    for (const { country, count } of raw) {
      const n = Number(count);
      counts.total += n;
      if (country === null) counts.noCountry += n;
      else counts.countries.push({ country, count: n });
    }
    counts.countries.sort(
      (a, b) => b.count - a.count || a.country.localeCompare(b.country),
    );
    return counts;
  }

  /** How many US resumes there are per state (optionally in one job category). */
  async stateCounts(category?: string): Promise<AdminStateCounts> {
    const qb = this.rows
      .createQueryBuilder('r')
      .select('r.state', 'state')
      .addSelect('COUNT(*)::int', 'count')
      .where('r.country = :us', { us: US_COUNTRY })
      .groupBy('r.state');
    if (category) qb.andWhere('r.category = :category', { category });
    const raw = await qb.getRawMany<{ state: string | null; count: number }>();
    const counts: AdminStateCounts = { states: [], noState: 0, total: 0 };
    for (const { state, count } of raw) {
      const n = Number(count);
      counts.total += n;
      if (state === null) counts.noState += n;
      else counts.states.push({ state, count: n });
    }
    counts.states.sort((a, b) => b.count - a.count || a.state.localeCompare(b.state));
    return counts;
  }

  /**
   * How many resumes one country has per city (optionally in one job category). "Pune" and
   * "pune " count as one city. Only the ADMIN_CITY_MAX biggest cities are listed.
   */
  async cityCounts(country: string, category?: string): Promise<AdminCityCounts> {
    const cityKey = `lower(btrim(coalesce(r.data->>'city', '')))`;
    const qb = this.rows
      .createQueryBuilder('r')
      .select(cityKey, 'key')
      .addSelect(`min(btrim(r.data->>'city'))`, 'city')
      .addSelect('COUNT(*)::int', 'count')
      .where('r.country = :country', { country })
      .groupBy(cityKey);
    if (category) qb.andWhere('r.category = :category', { category });
    const raw = await qb.getRawMany<{
      key: string;
      city: string | null;
      count: number;
    }>();
    const counts: AdminCityCounts = { cities: [], noCity: 0, total: 0 };
    for (const { key, city, count } of raw) {
      const n = Number(count);
      counts.total += n;
      if (!key || !city) counts.noCity += n;
      else counts.cities.push({ city, count: n });
    }
    counts.cities.sort((a, b) => b.count - a.count || a.city.localeCompare(b.city));
    counts.cities = counts.cities.slice(0, ADMIN_CITY_MAX);
    return counts;
  }

  /** `viewer` is who looked, for the log, e.g. "Admin <id>" or "Employer <id>". */
  async find(id: string, viewer: string): Promise<AdminResumeDetail> {
    const row = await this.rows.findOne({ where: { id } });
    if (!row) throw new NotFoundException('That resume does not exist.');
    this.logger.log(`${viewer} viewed resume ${id}`);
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
    location: locationOf(d, row.country, row.state),
    country: row.country,
    state: row.state,
    category: row.category,
    positionType: row.positionType,
    videoLink: text(d['videoLink']),
    hasPhoto: !!row.photoPath,
    updatedAt: row.updatedAt.toISOString(),
  };
}

/**
 * "Jersey City, NJ" in the US and "Pune, India" elsewhere. Resumes saved before City and
 * State were asked have one location text instead.
 */
function locationOf(
  d: Record<string, unknown>,
  country: string | null,
  state: string | null,
): string {
  const city = text(d['city']);
  const old = text(d['location']);
  if (!city && old) return old;
  const place = country === US_COUNTRY ? state : country && countryName(country);
  return [city, place].filter(Boolean).join(', ');
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/** Makes %, _ and \ in a search match themselves, not act as wildcards. */
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (c) => `\\${c}`);
}
