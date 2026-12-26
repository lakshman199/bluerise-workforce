import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type {
  AdminCompany,
  AdminUploadDetail,
  AdminUploadList,
  EmployerUploadDetail,
  EmployerUploadList,
  EmployerUploadSummary,
  ParsedResume,
  UploadProfile,
  UploadResumeResult,
} from '@bluerise/shared-types';
import { type FindOptionsWhere, ILike, In, Repository } from 'typeorm';

import type { AuthUser } from '../auth/supabase-auth.service';
import { AppConfigService } from '../config/app-config.service';
import { EmailService } from '../email/email.service';
import { ResumeParserService } from '../resume-parser/resume-parser.service';
import { escapeLike } from '../resumes/admin-resumes.service';
import { PhotoStorageService, type StoredPhoto } from '../resumes/photo-storage.service';
import { SavedResumeRow } from '../resumes/saved-resume.entity';
import { isUniqueViolation, newCompanyCode } from './codes';
import { EmployerUploadRow } from './employer-upload.entity';
import { EmployerRow } from './employer.entity';
import { inviteEmail } from './invite-email';

const DEFAULT_LIMIT = 25;
const CREATE_ATTEMPTS = 5;

export interface UploadListQuery {
  q?: string;
  limit?: number;
  offset?: number;
}

/**
 * Resumes employers upload for their own people.
 *
 * An employer's company is always found from the login (`owner_user_id`) and created the
 * first time they upload, from the company name they gave at sign-up. An upload ID from
 * the request is only ever used together with that company's ID, so one employer can never
 * read or delete another company's uploads. Admins see all of them.
 */
@Injectable()
export class EmployerUploadsService {
  private readonly logger = new Logger(EmployerUploadsService.name);

  constructor(
    @InjectRepository(EmployerRow)
    private readonly employers: Repository<EmployerRow>,
    @InjectRepository(EmployerUploadRow)
    private readonly uploads: Repository<EmployerUploadRow>,
    @InjectRepository(SavedResumeRow)
    private readonly resumes: Repository<SavedResumeRow>,
    private readonly parser: ResumeParserService,
    private readonly email: EmailService,
    private readonly photos: PhotoStorageService,
    private readonly config: AppConfigService,
  ) {}

  /**
   * Has Gemini read the text and saves the result. A resume with the same email as an
   * earlier upload of this company replaces it, so uploading a folder twice makes no
   * copies. Then emails the person once (see `invite`).
   */
  async upload(
    user: AuthUser,
    fileName: string,
    text: string,
  ): Promise<UploadResumeResult> {
    const employer = await this.mine(user, true);
    const parsed = await this.parser.parse(text.trim());
    const fields = {
      fileName: fileName.trim().slice(0, 255),
      resumeText: text.trim(),
      parsed,
      ...summaryFields(parsed),
    };

    const existing = fields.email
      ? await this.uploads.findOne({
          where: { employerId: employer.id, email: fields.email },
        })
      : null;
    if (existing) {
      await this.uploads.update({ id: existing.id }, { ...fields, uploadedBy: user.id });
      const updated = await this.uploads.findOneOrFail({ where: { id: existing.id } });
      return this.result(updated, employer, true);
    }
    try {
      const saved = await this.uploads.save(
        this.uploads.create({
          ...fields,
          employerId: employer.id,
          uploadedBy: user.id,
          invitedAt: null,
          userId: null,
        }),
      );
      this.logger.log(`Employer ${employer.id} uploaded resume ${saved.id}`);
      return this.result(saved, employer, false);
    } catch (error) {
      // The same email uploaded twice at the same moment: keep the one that won.
      if (!isUniqueViolation(error, 'employer_uploads_employer_email_key')) throw error;
      const winner = await this.uploads.findOneOrFail({
        where: { employerId: employer.id, email: fields.email },
      });
      return this.result(winner, null, true);
    }
  }

  /**
   * Emails the person on the resume that their BlueRise profile is ready, with a link to
   * sign up. At most once per upload, only with an email address, and not once they have
   * logged in. Sending is never allowed to fail the upload: it is simply tried again the
   * next time the same resume is uploaded.
   */
  private async invite(
    row: EmployerUploadRow,
    employer: EmployerRow,
  ): Promise<EmployerUploadRow> {
    if (!row.email || row.invitedAt || row.userId || !this.email.enabled) return row;
    const siteUrl = this.siteUrl();
    if (!siteUrl) return row;
    const sent = await this.email.send(
      inviteEmail({
        uploadId: row.id,
        to: row.email,
        firstName: row.parsed.firstName ?? '',
        company: employer.companyName,
        siteUrl,
      }),
    );
    if (!sent) {
      this.logger.warn(`Invitation for resume ${row.id} was not sent`);
      return row;
    }
    const invitedAt = new Date();
    await this.uploads.update({ id: row.id }, { invitedAt });
    this.logger.log(`Invitation sent for resume ${row.id}`);
    return { ...row, invitedAt };
  }

  /** The website's address for email links; null when it would point at this machine. */
  private siteUrl(): string | null {
    const url = this.config.app.frontendUrl;
    let host: string;
    try {
      host = new URL(url).hostname;
    } catch {
      return null;
    }
    const local = host === 'localhost' || host === '127.0.0.1';
    if (local && this.config.isProductionLike) {
      this.logger.warn('FRONTEND_URL points at localhost: invitation emails not sent');
      return null;
    }
    return url;
  }

  /** Invites the person (when `employer` is given), then answers the upload. */
  private async result(
    row: EmployerUploadRow,
    employer: EmployerRow | null,
    replaced: boolean,
  ): Promise<UploadResumeResult> {
    const after = employer ? await this.invite(row, employer) : row;
    const done = await this.completed([after]);
    return {
      ...toSummary(after, done),
      replaced,
      invitedNow: !row.invitedAt && !!after.invitedAt,
    };
  }

  async list(user: AuthUser, query: UploadListQuery): Promise<EmployerUploadList> {
    const employer = await this.mine(user, false);
    if (!employer) return { items: [], total: 0 };
    const [rows, total] = await this.search(query, employer.id);
    const done = await this.completed(rows);
    return { items: rows.map((row) => toSummary(row, done)), total };
  }

  async find(user: AuthUser, id: string): Promise<EmployerUploadDetail> {
    const row = await this.findMine(user, id);
    return toDetail(row, await this.profile(row));
  }

  /** The photo on the person's own saved resume, for one of my uploads. */
  async photo(user: AuthUser, id: string): Promise<StoredPhoto> {
    const row = await this.findMine(user, id);
    const saved = row.userId
      ? await this.resumes.findOne({ where: { userId: row.userId } })
      : null;
    const photo = saved?.photoPath ? await this.photos.get(saved.photoPath) : null;
    if (!photo) throw new NotFoundException('No saved photo.');
    return photo;
  }

  async remove(user: AuthUser, id: string): Promise<void> {
    const row = await this.findMine(user, id);
    await this.uploads.delete({ id: row.id });
    this.logger.log(`Employer ${row.employerId} deleted resume ${row.id}`);
  }

  /** Admin only: every upload, newest first, with the company that uploaded it. */
  async adminList(
    query: UploadListQuery & { company?: string },
  ): Promise<AdminUploadList> {
    const [rows, total] = await this.search(query, query.company);
    const names = await this.companyNames(rows.map((r) => r.employerId));
    const done = await this.completed(rows);
    return {
      items: rows.map((row) => ({
        ...toSummary(row, done),
        companyId: row.employerId,
        company: names.get(row.employerId) ?? '',
      })),
      total,
    };
  }

  async adminFind(id: string, adminId: string): Promise<AdminUploadDetail> {
    const row = await this.uploads.findOne({ where: { id } });
    if (!row) throw new NotFoundException('That resume does not exist.');
    this.logger.log(`Admin ${adminId} viewed uploaded resume ${id}`);
    const names = await this.companyNames([row.employerId]);
    return {
      ...toDetail(row, await this.profile(row)),
      company: names.get(row.employerId) ?? '',
    };
  }

  /** The person's own saved BlueRise resume, once they have linked and saved one. */
  private async profile(row: EmployerUploadRow): Promise<UploadProfile | null> {
    if (!row.userId) return null;
    const saved = await this.resumes.findOne({ where: { userId: row.userId } });
    if (!saved) return null;
    return {
      resumeId: saved.id,
      resume: saved.data,
      updatedAt: saved.updatedAt.toISOString(),
      hasPhoto: !!saved.photoPath,
    };
  }

  /** Linked job seekers (user IDs) among these uploads who have saved a resume. */
  private async completed(rows: EmployerUploadRow[]): Promise<Set<string>> {
    const ids = [
      ...new Set(rows.map((r) => r.userId).filter((id): id is string => !!id)),
    ];
    if (!ids.length) return new Set();
    const saved = await this.resumes.find({ where: { userId: In(ids) } });
    return new Set(saved.map((r) => r.userId));
  }

  /** Admin only: every company, by name, with its number of uploads. */
  async companies(): Promise<AdminCompany[]> {
    const rows = await this.employers.find({ order: { companyName: 'ASC' } });
    return Promise.all(
      rows.map(async (e) => ({
        id: e.id,
        name: e.companyName,
        uploads: await this.uploads.count({ where: { employerId: e.id } }),
      })),
    );
  }

  /** Newest first; `q` matches name, email, title, city or file name. */
  private search(query: UploadListQuery, employerId?: string) {
    const scope: FindOptionsWhere<EmployerUploadRow> = employerId ? { employerId } : {};
    const like = query.q ? ILike(`%${escapeLike(query.q)}%`) : null;
    const where = like
      ? (['fullName', 'email', 'title', 'city', 'fileName'] as const).map((field) => ({
          ...scope,
          [field]: like,
        }))
      : scope;
    return this.uploads.findAndCount({
      where,
      order: { updatedAt: 'DESC' },
      skip: query.offset ?? 0,
      take: query.limit ?? DEFAULT_LIMIT,
    });
  }

  private async findMine(user: AuthUser, id: string): Promise<EmployerUploadRow> {
    const employer = await this.mine(user, false);
    const row = employer
      ? await this.uploads.findOne({ where: { id, employerId: employer.id } })
      : null;
    if (!row) throw new NotFoundException('That resume does not exist.');
    return row;
  }

  private async companyNames(ids: string[]): Promise<Map<string, string>> {
    if (!ids.length) return new Map();
    const rows = await this.employers.find({ where: { id: In([...new Set(ids)]) } });
    return new Map(rows.map((e) => [e.id, e.companyName]));
  }

  /** The logged-in employer's company, created on first upload when `create` is true. */
  private async mine(user: AuthUser, create: true): Promise<EmployerRow>;
  private async mine(user: AuthUser, create: false): Promise<EmployerRow | null>;
  private async mine(user: AuthUser, create: boolean): Promise<EmployerRow | null> {
    const found = await this.employers.findOne({ where: { ownerUserId: user.id } });
    if (found || !create) return found;
    for (let attempt = 0; attempt < CREATE_ATTEMPTS; attempt += 1) {
      try {
        const created = await this.employers.save(
          this.employers.create({
            ownerUserId: user.id,
            companyCode: newCompanyCode(),
            companyName: companyNameFor(user),
            emailDomain: null,
          }),
        );
        this.logger.log(`Employer company ${created.id} created on first upload`);
        return created;
      } catch (error) {
        if (isUniqueViolation(error, 'employers_owner_user_id_key')) {
          // Two first uploads at once: the other one created it.
          return this.employers.findOneOrFail({ where: { ownerUserId: user.id } });
        }
        if (!isUniqueViolation(error, 'employers_company_code_key')) throw error;
      }
    }
    throw new Error('Could not create a company code.');
  }
}

/** The sign-up company name, or the email domain, so admins can tell companies apart. */
export function companyNameFor(user: AuthUser): string {
  const fromSignUp = user.companyName.trim();
  if (fromSignUp) return fromSignUp.slice(0, 120);
  const domain = user.email?.split('@')[1]?.trim();
  return (domain || 'Unnamed company').slice(0, 120);
}

/** The list columns, copied out of what Gemini read. */
export function summaryFields(parsed: ParsedResume) {
  const jobs = parsed.workExperience ?? [];
  const latest = jobs.find((j) => j.current) ?? jobs[0];
  return {
    fullName: [parsed.firstName, parsed.lastName]
      .map((v) => v?.trim() ?? '')
      .filter(Boolean)
      .join(' ')
      .slice(0, 170),
    email: (parsed.email ?? '').trim().toLowerCase().slice(0, 254),
    phone: (parsed.phone ?? '').trim().slice(0, 40),
    title: (latest?.jobTitle ?? '').trim().slice(0, 120),
    city: (parsed.city ?? '').trim().slice(0, 120),
  };
}

function toSummary(
  row: EmployerUploadRow,
  completed: Set<string>,
): EmployerUploadSummary {
  return {
    id: row.id,
    fileName: row.fileName,
    name: row.fullName,
    email: row.email,
    phone: row.phone,
    title: row.title,
    city: row.city,
    uploadedAt: row.updatedAt.toISOString(),
    invitedAt: row.invitedAt?.toISOString() ?? null,
    profileComplete: !!row.userId && completed.has(row.userId),
  };
}

function toDetail(
  row: EmployerUploadRow,
  profile: UploadProfile | null,
): EmployerUploadDetail {
  return {
    id: row.id,
    fileName: row.fileName,
    text: row.resumeText,
    parsed: row.parsed,
    uploadedAt: row.updatedAt.toISOString(),
    invitedAt: row.invitedAt?.toISOString() ?? null,
    profile,
  };
}
