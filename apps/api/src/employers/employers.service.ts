import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  type CompanyDomainStatus,
  type CompanySize,
  type EmployerCompany,
  type EmployerMember,
  type SaveCompanyRequest,
  emailDomain,
  isFreeEmailDomain,
} from '@bluerise/shared-types';
import { Repository } from 'typeorm';

import type { AuthUser } from '../auth/supabase-auth.service';
import { EmailService } from '../email/email.service';
import { isUniqueViolation, newCompanyCode } from './codes';
import { EmployerMemberRow } from './employer-member.entity';
import { EmployerRow } from './employer.entity';

const CODE_ATTEMPTS = 5;

/**
 * The employer's own side: their company profile and the people linked to it.
 *
 * Every method finds the company by its owner, the logged-in person. A member ID from the
 * request is only ever used together with that company's ID, so one employer can never
 * read or change another company's people.
 */
@Injectable()
export class EmployersService {
  private readonly logger = new Logger(EmployersService.name);

  constructor(
    @InjectRepository(EmployerRow)
    private readonly employers: Repository<EmployerRow>,
    @InjectRepository(EmployerMemberRow)
    private readonly members: Repository<EmployerMemberRow>,
    private readonly email: EmailService,
  ) {}

  async findMine(user: AuthUser): Promise<EmployerCompany | null> {
    const row = await this.employers.findOne({ where: { ownerUserId: user.id } });
    return row ? toCompany(row, user, this.email.enabled) : null;
  }

  /** Creates the company profile the first time, then updates it. */
  async saveMine(user: AuthUser, input: SaveCompanyRequest): Promise<EmployerCompany> {
    const fields = cleanFields(input);
    const existing = await this.employers.findOne({ where: { ownerUserId: user.id } });
    if (existing) {
      await this.employers.update({ id: existing.id }, fields);
      const updated = await this.employers.findOneOrFail({ where: { id: existing.id } });
      return toCompany(updated, user, this.email.enabled);
    }
    const created = await this.create(user, fields);
    this.logger.log('Employer company created');
    return toCompany(created, user, this.email.enabled);
  }

  async listMembers(user: AuthUser): Promise<EmployerMember[]> {
    const employer = await this.requireMine(user);
    const rows = await this.members.find({
      where: { employerId: employer.id },
      order: { status: 'DESC', name: 'ASC' },
    });
    return rows.map(toMember);
  }

  /** Approves a pending request to join the logged-in employer's company. */
  async approve(user: AuthUser, memberId: string): Promise<EmployerMember> {
    const employer = await this.requireMine(user);
    const row = await this.members.findOne({
      where: { id: memberId, employerId: employer.id },
    });
    if (!row) throw new NotFoundException('That person is not linked to your company.');
    if (row.status !== 'active') {
      row.status = 'active';
      row.confirmedAt = new Date();
      await this.members.update(
        { id: row.id, employerId: employer.id },
        { status: row.status, confirmedAt: row.confirmedAt },
      );
    }
    return toMember(row);
  }

  /** Declines a request, or removes someone from the logged-in employer's company. */
  async remove(user: AuthUser, memberId: string): Promise<void> {
    const employer = await this.requireMine(user);
    const result = await this.members.delete({ id: memberId, employerId: employer.id });
    if (!result.affected) {
      throw new NotFoundException('That person is not linked to your company.');
    }
  }

  private async requireMine(user: AuthUser): Promise<EmployerRow> {
    const row = await this.employers.findOne({ where: { ownerUserId: user.id } });
    if (!row) throw new ConflictException('Create your company profile first.');
    return row;
  }

  private async create(user: AuthUser, fields: CleanFields): Promise<EmployerRow> {
    let domain = companyDomainFor(user);
    for (let attempt = 0; attempt < CODE_ATTEMPTS; attempt += 1) {
      try {
        return await this.employers.save(
          this.employers.create({
            ...fields,
            ownerUserId: user.id,
            companyCode: newCompanyCode(),
            emailDomain: domain,
          }),
        );
      } catch (error) {
        if (isUniqueViolation(error, 'employers_email_domain_key')) {
          // Another company already uses this domain: create the profile without the
          // work email check (approval still works) rather than fail.
          this.logger.warn('Employer email domain already claimed by another company');
          domain = null;
          continue;
        }
        if (isUniqueViolation(error, 'employers_owner_user_id_key')) {
          throw new ConflictException(
            'Your company profile already exists. Reload the page.',
          );
        }
        if (isUniqueViolation(error, 'employers_company_code_key')) continue;
        throw error;
      }
    }
    throw new ConflictException(
      'Could not create the company right now. Please try again.',
    );
  }
}

type CleanFields = Omit<
  EmployerRow,
  'id' | 'ownerUserId' | 'companyCode' | 'emailDomain' | 'createdAt' | 'updatedAt'
>;

/** The domain for the work email check: from the owner's verified login email only. */
export function companyDomainFor(user: AuthUser): string | null {
  if (!user.emailConfirmed || !user.email) return null;
  const domain = emailDomain(user.email);
  return domain && !isFreeEmailDomain(domain) ? domain : null;
}

function domainStatus(
  row: EmployerRow,
  owner: AuthUser,
  emailOn: boolean,
): CompanyDomainStatus {
  if (row.emailDomain) return emailOn ? 'on' : 'email_off';
  return companyDomainFor(owner) ? 'claimed' : 'free_email';
}

function toCompany(row: EmployerRow, owner: AuthUser, emailOn: boolean): EmployerCompany {
  return {
    companyCode: row.companyCode,
    companyName: row.companyName,
    industry: row.industry,
    companySize: row.companySize as CompanySize | null,
    website: row.website,
    phoneCountry: row.phoneCountry,
    phone: row.phone,
    city: row.city,
    state: row.state,
    about: row.about,
    emailDomain: row.emailDomain,
    domainStatus: domainStatus(row, owner, emailOn),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toMember(row: EmployerMemberRow): EmployerMember {
  return {
    id: row.id,
    name: row.name,
    loginEmail: row.loginEmail,
    workEmail: row.workEmail,
    status: row.status,
    method: row.method,
    requestedAt: row.createdAt.toISOString(),
    confirmedAt: row.confirmedAt ? row.confirmedAt.toISOString() : null,
  };
}

function cleanFields(input: SaveCompanyRequest): CleanFields {
  return {
    companyName: input.companyName.trim(),
    industry: optional(input.industry),
    companySize: input.companySize ?? null,
    website: website(input.website),
    phoneCountry: input.phone?.trim() ? optional(input.phoneCountry) : null,
    phone: optional(input.phone),
    city: optional(input.city),
    state: optional(input.state),
    about: optional(input.about),
  };
}

function optional(value: string | null | undefined): string | null {
  return value?.trim() ? value.trim() : null;
}

/** Accepts "acme.com" or "https://acme.com/jobs"; stores a full https address. */
function website(value: string | null | undefined): string | null {
  const text = optional(value);
  if (!text) return null;
  const withScheme = /^https?:\/\//i.test(text) ? text : `https://${text}`;
  try {
    const url = new URL(withScheme);
    if (url.hostname.includes('.') && !url.username && !url.password) {
      return url.toString().replace(/\/$/, '');
    }
  } catch {
    // Falls through to the error below.
  }
  throw new UnprocessableEntityException(['Enter a website like acme.com.']);
}
