import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type {
  AdminResumeDetail,
  AdminResumeList,
  AdminResumeSummary,
} from '@bluerise/shared-types';
import { In, Repository } from 'typeorm';

import { isActiveMemberSql } from '../employers/active-member';
import { EmployerMemberRow } from '../employers/employer-member.entity';
import { EmployerRow } from '../employers/employer.entity';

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
    @InjectRepository(EmployerMemberRow)
    private readonly members: Repository<EmployerMemberRow>,
    @InjectRepository(EmployerRow)
    private readonly employers: Repository<EmployerRow>,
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
    if (query.company === 'any') {
      qb.andWhere(isActiveMemberSql('r.user_id'));
    } else if (query.company === 'none') {
      qb.andWhere(`NOT ${isActiveMemberSql('r.user_id')}`);
    } else if (query.company) {
      qb.andWhere(isActiveMemberSql('r.user_id', 'companyId'), {
        companyId: query.company,
      });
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
    const companies = await this.companiesOf(rows.map((r) => r.userId));
    return {
      items: rows.map((row) => toSummary(row, companies.get(row.userId) ?? null)),
      total,
    };
  }

  /** The company name of each user who is an approved worker of one. */
  private async companiesOf(userIds: string[]): Promise<Map<string, string>> {
    if (!userIds.length) return new Map();
    const members = await this.members.find({
      where: { userId: In(userIds), status: 'active' },
    });
    if (!members.length) return new Map();
    const employers = await this.employers.find({
      where: { id: In([...new Set(members.map((m) => m.employerId))]) },
    });
    const names = new Map(employers.map((e) => [e.id, e.companyName]));
    return new Map(
      members.flatMap((m) => {
        const name = names.get(m.employerId);
        return name ? [[m.userId, name] as const] : [];
      }),
    );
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

function toSummary(row: SavedResumeRow, company: string | null): AdminResumeSummary {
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
    company,
  };
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/** Makes %, _ and \ in a search match themselves, not act as wildcards. */
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (c) => `\\${c}`);
}
