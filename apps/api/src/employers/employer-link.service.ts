import {
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  type CompanyLookup,
  type EmployerMemberMethod,
  type MyEmployerLink,
  WORK_EMAIL_CODE_MINUTES,
  emailMatchesDomain,
  normalizeCompanyCode,
} from '@bluerise/shared-types';
import { MoreThan, Repository } from 'typeorm';

import { AppConfigService } from '../config/app-config.service';
import type { AuthUser } from '../auth/supabase-auth.service';
import { EmailService } from '../email/email.service';
import { emailCodeMatches, hashEmailCode, newEmailCode } from './codes';
import { EmployerMemberRow } from './employer-member.entity';
import { EmployerRow } from './employer.entity';
import { WorkEmailCodeRow } from './work-email-code.entity';

/** Wrong guesses allowed per code. */
export const MAX_CODE_ATTEMPTS = 5;
/** Codes one person can ask for per hour, and the wait between two of them. */
export const MAX_CODES_PER_HOUR = 5;
export const RESEND_WAIT_SECONDS = 60;

/**
 * The worker's side: joining an employer's company with its company code.
 *
 * There are two ways to prove they work there:
 * 1. A 6-digit code sent to their company email. The email's domain must match the
 *    company's domain, which came from the employer's own verified login email.
 * 2. A request the employer approves, for people without a company email.
 */
@Injectable()
export class EmployerLinkService {
  private readonly logger = new Logger(EmployerLinkService.name);

  constructor(
    @InjectRepository(EmployerRow)
    private readonly employers: Repository<EmployerRow>,
    @InjectRepository(EmployerMemberRow)
    private readonly members: Repository<EmployerMemberRow>,
    @InjectRepository(WorkEmailCodeRow)
    private readonly codes: Repository<WorkEmailCodeRow>,
    private readonly email: EmailService,
    private readonly config: AppConfigService,
  ) {}

  async mine(user: AuthUser): Promise<MyEmployerLink | null> {
    const member = await this.members.findOne({ where: { userId: user.id } });
    if (!member) return null;
    const employer = await this.employers.findOne({ where: { id: member.employerId } });
    return employer ? toLink(employer, member) : null;
  }

  async lookup(companyCode: string): Promise<CompanyLookup> {
    return this.hideDomainWithoutEmail(toLookup(await this.findByCode(companyCode)));
  }

  /**
   * Without RESEND_API_KEY no code can be emailed, so the website is told there is no
   * company email check and offers only "Ask to join". Adding the key turns it back on.
   */
  private hideDomainWithoutEmail<T extends CompanyLookup>(value: T): T {
    return this.email.enabled ? value : { ...value, emailDomain: null };
  }

  /**
   * Emails a 6-digit code to the worker's company email. Answers null when the code was
   * sent, or the new link when no code was needed (their verified login email is already
   * the company email).
   */
  async sendWorkEmailCode(
    user: AuthUser,
    companyCode: string,
    workEmail: string,
  ): Promise<MyEmployerLink | null> {
    const employer = await this.findByCode(companyCode);
    await this.checkCanJoin(user, employer);
    if (!employer.emailDomain) {
      throw new ConflictException(
        `${employer.companyName} does not use the company email check. Ask them to approve you instead.`,
      );
    }
    const address = workEmail.trim().toLowerCase();
    if (!emailMatchesDomain(address, employer.emailDomain)) {
      throw new UnprocessableEntityException([
        `Use your company email ending in @${employer.emailDomain}.`,
      ]);
    }
    if (user.emailConfirmed && address === user.email?.toLowerCase()) {
      // Their login email is already verified by Supabase: no second email needed.
      return this.join(user, employer, 'work_email', address);
    }
    await this.checkSendLimits(user);

    const code = newEmailCode();
    await this.codes.save(
      this.codes.create({
        userId: user.id,
        employerId: employer.id,
        workEmail: address,
        codeHash: hashEmailCode(user.id, code),
        attempts: 0,
        expiresAt: new Date(Date.now() + WORK_EMAIL_CODE_MINUTES * 60_000),
      }),
    );

    if (!this.email.enabled) {
      if (!this.config.isProductionLike) {
        // Local development without RESEND_API_KEY: show the code in the API terminal so
        // the flow can be tested. Never happens on staging or production.
        this.logger.warn(`Work email code (local testing only, no email sent): ${code}`);
        return null;
      }
      throw new ServiceUnavailableException(
        'Company email checks are not switched on yet. Ask your employer to approve you instead.',
      );
    }
    await this.email.send(workEmailMessage(address, employer.companyName, code));
    return null;
  }

  /** Checks the 6-digit code and, when it is right, links the worker to the company. */
  async confirmWorkEmail(
    user: AuthUser,
    companyCode: string,
    workEmail: string,
    code: string,
  ): Promise<MyEmployerLink> {
    const employer = await this.findByCode(companyCode);
    await this.checkCanJoin(user, employer);
    const address = workEmail.trim().toLowerCase();
    const row = await this.codes.findOne({
      where: { userId: user.id },
      order: { createdAt: 'DESC' },
    });
    const usable =
      row &&
      row.employerId === employer.id &&
      row.workEmail === address &&
      row.expiresAt.getTime() > Date.now() &&
      row.attempts < MAX_CODE_ATTEMPTS;
    if (!usable) {
      throw new UnprocessableEntityException([
        'This code has expired or was used too many times. Send a new code.',
      ]);
    }
    if (!emailCodeMatches(user.id, code.trim(), row.codeHash)) {
      await this.codes.update({ id: row.id }, { attempts: row.attempts + 1 });
      throw new UnprocessableEntityException([
        'That code is not right. Check the email.',
      ]);
    }
    await this.codes.delete({ userId: user.id });
    return this.join(user, employer, 'work_email', address);
  }

  /** For workers without a company email: the employer approves them later. */
  async requestApproval(user: AuthUser, companyCode: string): Promise<MyEmployerLink> {
    const employer = await this.findByCode(companyCode);
    const current = await this.checkCanJoin(user, employer);
    if (current?.employerId === employer.id) {
      return toLink(employer, current);
    }
    return this.join(user, employer, 'employer_approval', null);
  }

  async leave(user: AuthUser): Promise<void> {
    await this.members.delete({ userId: user.id });
    await this.codes.delete({ userId: user.id });
  }

  private async findByCode(companyCode: string): Promise<EmployerRow> {
    const code = normalizeCompanyCode(companyCode);
    const employer = code
      ? await this.employers.findOne({ where: { companyCode: code } })
      : null;
    if (!employer) {
      throw new NotFoundException(
        'No company has that code. Check it with your employer.',
      );
    }
    return employer;
  }

  /** Refuses joining one's own company, or a second company while linked to another. */
  private async checkCanJoin(
    user: AuthUser,
    employer: EmployerRow,
  ): Promise<EmployerMemberRow | null> {
    if (employer.ownerUserId === user.id) {
      throw new ConflictException('This is your own company.');
    }
    const current = await this.members.findOne({ where: { userId: user.id } });
    if (current?.status === 'active' && current.employerId !== employer.id) {
      throw new ConflictException(
        'You are already linked to another company. Leave it first, then join this one.',
      );
    }
    return current;
  }

  private async checkSendLimits(user: AuthUser): Promise<void> {
    const recent = await this.codes.find({
      where: { userId: user.id, createdAt: MoreThan(new Date(Date.now() - 3_600_000)) },
      order: { createdAt: 'DESC' },
    });
    const waitUntil = recent[0]
      ? recent[0].createdAt.getTime() + RESEND_WAIT_SECONDS * 1000
      : 0;
    if (recent.length >= MAX_CODES_PER_HOUR || waitUntil > Date.now()) {
      throw new HttpException(
        recent.length >= MAX_CODES_PER_HOUR
          ? 'Too many codes requested. Please try again in an hour.'
          : 'Please wait a minute before asking for another code.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  private async join(
    user: AuthUser,
    employer: EmployerRow,
    method: EmployerMemberMethod,
    workEmail: string | null,
  ): Promise<MyEmployerLink> {
    const verified = method === 'work_email';
    await this.members.upsert(
      {
        userId: user.id,
        employerId: employer.id,
        status: verified ? 'active' : 'pending',
        method,
        name: user.name,
        loginEmail: user.email ?? '',
        workEmail,
        confirmedAt: verified ? new Date() : null,
      },
      { conflictPaths: ['userId'] },
    );
    const member = await this.members.findOneOrFail({ where: { userId: user.id } });
    this.logger.log(
      verified ? 'Worker linked to employer' : 'Worker asked to join employer',
    );
    return toLink(employer, member);
  }
}

function toLookup(employer: EmployerRow): CompanyLookup {
  return {
    companyCode: employer.companyCode,
    companyName: employer.companyName,
    emailDomain: employer.emailDomain,
  };
}

function toLink(employer: EmployerRow, member: EmployerMemberRow): MyEmployerLink {
  return {
    ...toLookup(employer),
    status: member.status,
    method: member.method,
    workEmail: member.workEmail,
  };
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

export function workEmailMessage(to: string, companyName: string, code: string) {
  const subject = `Your BlueRise code: ${code}`;
  const text = [
    `Your code to confirm you work at ${companyName} is: ${code}`,
    '',
    `Enter it on the BlueRise website. It expires in ${WORK_EMAIL_CODE_MINUTES} minutes.`,
    "If you didn't ask for this, you can ignore this email.",
  ].join('\n');
  const html = `<p>Your code to confirm you work at <strong>${escapeHtml(companyName)}</strong> is:</p>
<p style="font-size:28px;letter-spacing:6px;font-weight:bold">${code}</p>
<p>Enter it on the BlueRise website. It expires in ${WORK_EMAIL_CODE_MINUTES} minutes.</p>
<p>If you didn't ask for this, you can ignore this email.</p>`;
  return { to, subject, text, html };
}
