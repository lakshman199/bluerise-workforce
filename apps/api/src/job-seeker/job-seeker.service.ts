import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type {
  CreateJobSeekerRequest,
  JobSeekerSubmissionReceipt,
} from '@bluerise/shared-types';
import { createHash } from 'node:crypto';
import { Repository } from 'typeorm';

import { JobSeekerSubmission } from './job-seeker.entity';
import type { CheckedResume } from './resume-file';

const USER_AGENT_MAX_LENGTH = 512;

export interface JobSeekerRequestMeta {
  ip?: string;
  userAgent?: string;
}

@Injectable()
export class JobSeekerService {
  private readonly logger = new Logger(JobSeekerService.name);

  constructor(
    @InjectRepository(JobSeekerSubmission)
    private readonly submissions: Repository<JobSeekerSubmission>,
  ) {}

  async create(
    input: CreateJobSeekerRequest,
    resume: CheckedResume | null,
    meta: JobSeekerRequestMeta = {},
  ): Promise<JobSeekerSubmissionReceipt> {
    const roles = [...new Set(input.roles)];
    const submission = this.submissions.create({
      titlePrefix: input.titlePrefix ?? null,
      middleName: input.middleName ?? null,
      preferredName: input.preferredName ?? null,
      addressLine1: input.addressLine1,
      addressLine2: input.addressLine2 ?? null,
      city: input.city,
      stateProvince: input.stateProvince,
      country: input.country,
      firstName: input.firstName.trim(),
      lastName: input.lastName.trim(),
      phone: input.phone.trim(),
      email: input.email.trim().toLowerCase(),
      postalCode: input.postalCode.trim(),
      workStatus: input.workStatus,
      roles,
      roleOther:
        roles.includes('other') && input.roleOther ? input.roleOther.trim() : null,
      experienceYears: input.experienceYears ?? null,
      expectedHourlyPay: input.expectedHourlyPay ?? null,
      // Certificates, days and shifts are no longer asked on the form; store [] when absent.
      certifications: [...new Set(input.certifications ?? [])],
      certificationOther: input.certificationOther?.trim() || null,
      languages: input.languages?.trim() || null,
      days: [...new Set(input.days ?? [])],
      shifts: [...new Set(input.shifts ?? [])],
      jobType: input.jobType,
      earliestStart: input.earliestStart ?? null,
      travelMiles: input.travelMiles ?? null,
      hasCar: input.hasCar ?? null,
      workAuthorized: input.workAuthorized,
      resumeFileName: resume?.fileName ?? null,
      resumeContentType: resume?.contentType ?? null,
      resumeSizeBytes: resume?.sizeBytes ?? null,
      resumeData: resume?.data ?? null,
      consentedAt: new Date(),
      sourceIpHash: hashIp(meta.ip),
      userAgent: meta.userAgent ? meta.userAgent.slice(0, USER_AGENT_MAX_LENGTH) : null,
      status: 'received',
    });

    const saved = await this.submissions.save(submission);

    // Persist the application only. Never log names, contact details, or the resume.
    this.logger.log(
      `Job seeker application stored (${saved.id}, resume: ${resume ? 'yes' : 'no'})`,
    );

    return {
      id: saved.id,
      receivedAt: (saved.createdAt ?? new Date()).toISOString(),
      stored: true,
      resumeStored: resume !== null,
    };
  }
}

function hashIp(ip: string | undefined): string | null {
  return ip ? createHash('sha256').update(ip).digest('hex') : null;
}
