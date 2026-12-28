import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type {
  TalentPoolDetail,
  TalentPoolList,
  TalentPoolSummary,
} from '@bluerise/shared-types';
import { ILike, Repository } from 'typeorm';

import { escapeLike } from '../resumes/admin-resumes.service';
import { JobSeekerSubmission } from './job-seeker.entity';

const DEFAULT_LIMIT = 25;

export interface TalentPoolQuery {
  q?: string;
  limit?: number;
  offset?: number;
}

export interface TalentPoolResume {
  fileName: string;
  contentType: string;
  data: Buffer;
}

/**
 * Read-only access to talent pool sign-ups for BlueRise admins and employers. On the form
 * each person agreed that BlueRise may share their details and resume with employers.
 * Views are logged with IDs only, never names or contact details. The network details
 * kept with each sign-up (IP hash, browser) are never returned.
 */
@Injectable()
export class TalentPoolService {
  private readonly logger = new Logger(TalentPoolService.name);

  constructor(
    @InjectRepository(JobSeekerSubmission)
    private readonly rows: Repository<JobSeekerSubmission>,
  ) {}

  /** Newest first; `q` matches first or last name, email, phone or city. */
  async list(query: TalentPoolQuery): Promise<TalentPoolList> {
    const like = query.q ? ILike(`%${escapeLike(query.q)}%`) : null;
    const where = like
      ? (['firstName', 'lastName', 'email', 'phone', 'city'] as const).map((field) => ({
          [field]: like,
        }))
      : {};
    const [rows, total] = await this.rows.findAndCount({
      where,
      order: { createdAt: 'DESC' },
      skip: query.offset ?? 0,
      take: query.limit ?? DEFAULT_LIMIT,
    });
    return { items: rows.map(toSummary), total };
  }

  /** `viewer` is who looked, for the log, e.g. "Admin <id>" or "Employer <id>". */
  async find(id: string, viewer: string): Promise<TalentPoolDetail> {
    const row = await this.rows.findOne({ where: { id } });
    if (!row) throw new NotFoundException('That talent pool sign-up does not exist.');
    this.logger.log(`${viewer} viewed talent pool sign-up ${id}`);
    return toDetail(row);
  }

  /** The resume file sent with the form. */
  async resume(id: string, viewer: string): Promise<TalentPoolResume> {
    const row = await this.rows.findOne({
      where: { id },
      select: {
        id: true,
        resumeFileName: true,
        resumeContentType: true,
        resumeData: true,
      },
    });
    if (!row?.resumeData || !row.resumeFileName) {
      throw new NotFoundException('No resume file was sent with this sign-up.');
    }
    this.logger.log(`${viewer} downloaded the resume of talent pool sign-up ${id}`);
    return {
      fileName: row.resumeFileName,
      contentType: row.resumeContentType || 'application/octet-stream',
      data: row.resumeData,
    };
  }
}

function toSummary(row: JobSeekerSubmission): TalentPoolSummary {
  return {
    id: row.id,
    name: [row.firstName, row.lastName].filter(Boolean).join(' '),
    email: row.email,
    phone: row.phone,
    city: row.city,
    stateProvince: row.stateProvince,
    country: row.country,
    roles: row.roles ?? [],
    roleOther: row.roleOther,
    workStatus: row.workStatus,
    jobType: row.jobType,
    hasResume: !!row.resumeFileName,
    submittedAt: row.createdAt.toISOString(),
  };
}

function toDetail(row: JobSeekerSubmission): TalentPoolDetail {
  return {
    ...toSummary(row),
    titlePrefix: row.titlePrefix,
    firstName: row.firstName,
    middleName: row.middleName,
    lastName: row.lastName,
    preferredName: row.preferredName,
    addressLine1: row.addressLine1,
    addressLine2: row.addressLine2,
    postalCode: row.postalCode,
    experienceYears: row.experienceYears,
    expectedHourlyPay: row.expectedHourlyPay,
    certifications: row.certifications ?? [],
    certificationOther: row.certificationOther,
    languages: row.languages,
    days: row.days ?? [],
    shifts: row.shifts ?? [],
    earliestStart: row.earliestStart,
    travelMiles: row.travelMiles,
    hasCar: row.hasCar,
    workAuthorized: row.workAuthorized,
    resumeFileName: row.resumeFileName,
  };
}
