import { ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type {
  EmployerCandidateRequest,
  EmployerMemberResume,
  JobSeekerDetail,
  JobSeekerList,
} from '@bluerise/shared-types';
import { Repository } from 'typeorm';

import type { AuthUser } from '../auth/supabase-auth.service';
import { PhotoStorageService, type StoredPhoto } from '../resumes/photo-storage.service';
import { escapeLike } from '../resumes/admin-resumes.service';
import { SavedResumeRow } from '../resumes/saved-resume.entity';
import { isActiveMemberSql } from './active-member';
import { anonymousResume, jobSeekerSummary } from './anonymize';
import { CandidateRequestRow } from './candidate-request.entity';
import { isUniqueViolation } from './codes';
import type { ListJobSeekersDto } from './dto/list-job-seekers.dto';
import { EmployerMemberRow } from './employer-member.entity';
import { EmployerRow } from './employer.entity';

const DEFAULT_LIMIT = 25;

/**
 * What an employer may read of saved resumes:
 * - the whole resume of their own approved (active) people, and
 * - everyone else who is not an approved worker of any company, without personal details.
 *
 * The company is always the logged-in employer's own. People of other companies, and
 * pending requests, are never shown in full.
 */
@Injectable()
export class EmployerTalentService {
  private readonly logger = new Logger(EmployerTalentService.name);

  constructor(
    @InjectRepository(EmployerRow)
    private readonly employers: Repository<EmployerRow>,
    @InjectRepository(EmployerMemberRow)
    private readonly members: Repository<EmployerMemberRow>,
    @InjectRepository(SavedResumeRow)
    private readonly resumes: Repository<SavedResumeRow>,
    private readonly photos: PhotoStorageService,
    @InjectRepository(CandidateRequestRow)
    private readonly requests: Repository<CandidateRequestRow>,
  ) {}

  /** The full saved resume of one of my approved people. */
  async memberResume(user: AuthUser, memberId: string): Promise<EmployerMemberResume> {
    const { employer, member } = await this.myActiveMember(user, memberId);
    const row = await this.resumes.findOne({ where: { userId: member.userId } });
    this.logger.log(`Employer ${employer.id} viewed the resume of member ${member.id}`);
    return {
      memberId: member.id,
      name: member.name,
      resume: row ? row.data : null,
      updatedAt: row ? row.updatedAt.toISOString() : null,
      hasPhoto: !!row?.photoPath,
    };
  }

  async memberPhoto(user: AuthUser, memberId: string): Promise<StoredPhoto> {
    const { member } = await this.myActiveMember(user, memberId);
    const row = await this.resumes.findOne({ where: { userId: member.userId } });
    const photo = row?.photoPath ? await this.photos.get(row.photoPath) : null;
    if (!photo) throw new NotFoundException('No saved photo.');
    return photo;
  }

  /** Job seekers who are nobody's approved worker, newest first, without personal details. */
  async listJobSeekers(user: AuthUser, query: ListJobSeekersDto): Promise<JobSeekerList> {
    await this.requireMine(user);
    const qb = this.resumes
      .createQueryBuilder('r')
      .where(`NOT ${isActiveMemberSql('r.user_id')}`)
      .andWhere('r.user_id <> :me', { me: user.id })
      .orderBy('r.updatedAt', 'DESC')
      .skip(query.offset ?? 0)
      .take(query.limit ?? DEFAULT_LIMIT);
    if (query.category) {
      qb.andWhere('r.category = :category', { category: query.category });
    }
    if (query.q) {
      // Only work fields are searched. Searching names or contact details would let an
      // employer find out who someone is by guessing.
      qb.andWhere(
        `(r.data->>'title' ILIKE :q
          OR r.category ILIKE :q
          OR r.position_type ILIKE :q
          OR r.data->>'skills' ILIKE :q)`,
        { q: `%${escapeLike(query.q)}%` },
      );
    }
    const [rows, total] = await qb.getManyAndCount();
    return { items: rows.map(jobSeekerSummary), total };
  }

  /** One job seeker's resume, without personal details. */
  async jobSeeker(user: AuthUser, id: string): Promise<JobSeekerDetail> {
    const { employer, row } = await this.findJobSeeker(user, id);
    const request = await this.requests.findOne({
      where: { employerId: employer.id, userId: row.userId },
    });
    this.logger.log(`Employer ${employer.id} viewed job seeker ${row.id}`);
    return {
      id: row.id,
      resume: anonymousResume(row.data),
      updatedAt: row.updatedAt.toISOString(),
      request: request ? toEmployerRequest(request) : null,
    };
  }

  /**
   * Asks BlueRise for this job seeker. Asking again keeps the first request. The employer
   * gets no personal details back: BlueRise admins follow up by hand.
   */
  async requestCandidate(
    user: AuthUser,
    id: string,
    note: string | undefined,
  ): Promise<EmployerCandidateRequest> {
    const { employer, row } = await this.findJobSeeker(user, id);
    const where = { employerId: employer.id, userId: row.userId };
    const existing = await this.requests.findOne({ where });
    if (existing) return toEmployerRequest(existing);
    try {
      const saved = await this.requests.save(
        this.requests.create({
          ...where,
          resumeId: row.id,
          requestedByEmail: user.email ?? '',
          note: note?.trim() ?? '',
          status: 'new',
        }),
      );
      this.logger.log(`Employer ${employer.id} requested job seeker ${row.id}`);
      return toEmployerRequest(saved);
    } catch (error) {
      // Two clicks at once: the other one saved it.
      if (!isUniqueViolation(error, 'candidate_requests_employer_user_key')) throw error;
      return toEmployerRequest(await this.requests.findOneOrFail({ where }));
    }
  }

  /** A saved resume this employer may see blanked out, or 404. */
  private async findJobSeeker(user: AuthUser, id: string) {
    const employer = await this.requireMine(user);
    const row = await this.resumes.findOne({ where: { id } });
    // People of a company are never shown here, not even blanked out.
    const isWorker =
      row &&
      (await this.members.findOne({ where: { userId: row.userId, status: 'active' } }));
    if (!row || isWorker || row.userId === user.id) {
      throw new NotFoundException('That job seeker does not exist.');
    }
    return { employer, row };
  }

  private async myActiveMember(user: AuthUser, memberId: string) {
    const employer = await this.requireMine(user);
    const member = await this.members.findOne({
      where: { id: memberId, employerId: employer.id, status: 'active' },
    });
    if (!member) {
      throw new NotFoundException(
        'That person is not an approved worker of your company.',
      );
    }
    return { employer, member };
  }

  private async requireMine(user: AuthUser): Promise<EmployerRow> {
    const row = await this.employers.findOne({ where: { ownerUserId: user.id } });
    if (!row) throw new ConflictException('Create your company profile first.');
    return row;
  }
}

function toEmployerRequest(row: CandidateRequestRow): EmployerCandidateRequest {
  return { note: row.note, requestedAt: row.createdAt.toISOString() };
}
