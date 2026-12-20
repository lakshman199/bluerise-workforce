import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type {
  AdminCandidateRequest,
  AdminCandidateRequestList,
  AdminCompany,
  CandidateRequestStatus,
} from '@bluerise/shared-types';
import { In, Repository } from 'typeorm';

import { SavedResumeRow } from '../resumes/saved-resume.entity';
import { CandidateRequestRow } from './candidate-request.entity';
import { EmployerMemberRow } from './employer-member.entity';
import { EmployerRow } from './employer.entity';

const DEFAULT_LIMIT = 25;

/** Admin only: the companies, and the candidate requests BlueRise follows up by hand. */
@Injectable()
export class AdminEmployersService {
  private readonly logger = new Logger(AdminEmployersService.name);

  constructor(
    @InjectRepository(EmployerRow)
    private readonly employers: Repository<EmployerRow>,
    @InjectRepository(EmployerMemberRow)
    private readonly members: Repository<EmployerMemberRow>,
    @InjectRepository(CandidateRequestRow)
    private readonly requests: Repository<CandidateRequestRow>,
    @InjectRepository(SavedResumeRow)
    private readonly resumes: Repository<SavedResumeRow>,
  ) {}

  /** Every company by name, with its number of approved workers. */
  async companies(): Promise<AdminCompany[]> {
    const rows = await this.employers.find({ order: { companyName: 'ASC' } });
    const active = await this.members.find({ where: { status: 'active' } });
    const people = new Map<string, number>();
    for (const m of active) people.set(m.employerId, (people.get(m.employerId) ?? 0) + 1);
    return rows.map((e) => ({
      id: e.id,
      name: e.companyName,
      people: people.get(e.id) ?? 0,
    }));
  }

  /** Requests, newest first; `status` narrows to one status. */
  async listRequests(query: {
    status?: CandidateRequestStatus;
    limit?: number;
    offset?: number;
  }): Promise<AdminCandidateRequestList> {
    const [rows, total] = await this.requests.findAndCount({
      where: query.status ? { status: query.status } : {},
      order: { createdAt: 'DESC' },
      skip: query.offset ?? 0,
      take: query.limit ?? DEFAULT_LIMIT,
    });
    return { items: await this.withDetails(rows), total };
  }

  async updateStatus(
    id: string,
    status: CandidateRequestStatus,
    adminId: string,
  ): Promise<AdminCandidateRequest> {
    const row = await this.requests.findOne({ where: { id } });
    if (!row) throw new NotFoundException('That request does not exist.');
    await this.requests.update({ id }, { status });
    this.logger.log(`Admin ${adminId} set candidate request ${id} to ${status}`);
    const updated = await this.requests.findOneOrFail({ where: { id } });
    const [item] = await this.withDetails([updated]);
    return item!;
  }

  private async withDetails(
    rows: CandidateRequestRow[],
  ): Promise<AdminCandidateRequest[]> {
    if (!rows.length) return [];
    const employers = await this.employers.find({
      where: { id: In([...new Set(rows.map((r) => r.employerId))]) },
    });
    const resumeIds = rows.map((r) => r.resumeId).filter((id): id is string => !!id);
    const resumes = resumeIds.length
      ? await this.resumes.find({ where: { id: In(resumeIds) } })
      : [];
    const employerById = new Map(employers.map((e) => [e.id, e]));
    const resumeById = new Map(resumes.map((r) => [r.id, r]));

    return rows.map((row) => {
      const e = employerById.get(row.employerId);
      const resume = row.resumeId ? resumeById.get(row.resumeId) : undefined;
      const d = resume?.data ?? {};
      return {
        id: row.id,
        status: row.status,
        note: row.note,
        requestedAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
        requestedByEmail: row.requestedByEmail,
        company: {
          name: e?.companyName ?? '',
          phoneCountry: e?.phoneCountry ?? null,
          phone: e?.phone ?? null,
          website: e?.website ?? null,
          city: e?.city ?? null,
          state: e?.state ?? null,
        },
        jobSeeker: resume
          ? {
              resumeId: resume.id,
              name: [text(d['first']), text(d['last'])].filter(Boolean).join(' '),
              email: text(d['email']),
              phone: text(d['phone']),
              title: text(d['title']),
            }
          : null,
      };
    });
  }
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}
