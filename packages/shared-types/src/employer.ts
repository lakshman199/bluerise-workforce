/**
 * Employers (client companies) and the workers linked to them.
 *
 * An employer account creates one company profile and gets a random company code. A worker
 * enters that code and proves they work there, either with a 6-digit code sent to their
 * company email (its domain must match the company's) or by asking the employer to
 * approve them.
 */

export const COMPANY_SIZES = ['1-10', '11-50', '51-200', '201-500', '500+'] as const;
export type CompanySize = (typeof COMPANY_SIZES)[number];

export const COMPANY_NAME_MAX = 120;
export const COMPANY_TEXT_MAX = 120;
export const COMPANY_ABOUT_MAX = 1000;

/** Company codes look like BR-7K3Q9M: no 0/O, 1/I/L, so they are easy to read aloud. */
export const COMPANY_CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const COMPANY_CODE_LENGTH = 6;
export const COMPANY_CODE_PATTERN = /^BR-[2-9A-HJKMNP-Z]{6}$/;

/** Turns "br 7k3q9m" or "7K3Q9M" into "BR-7K3Q9M"; returns null when it cannot be a code. */
export function normalizeCompanyCode(value: string): string | null {
  const compact = value
    .toUpperCase()
    .replace(/[\s-]+/g, '')
    .replace(/^BR/, '');
  const code = `BR-${compact}`;
  return COMPANY_CODE_PATTERN.test(code) ? code : null;
}

/**
 * Email providers anyone can sign up with. A domain from this list proves nothing about
 * where someone works, so it is never used for the work email check.
 */
export const FREE_EMAIL_DOMAINS: readonly string[] = [
  'aol.com',
  'att.net',
  'comcast.net',
  'fastmail.com',
  'gmail.com',
  'gmx.com',
  'gmx.net',
  'googlemail.com',
  'hey.com',
  'hotmail.com',
  'icloud.com',
  'live.com',
  'mac.com',
  'mail.com',
  'me.com',
  'msn.com',
  'outlook.com',
  'pm.me',
  'proton.me',
  'protonmail.com',
  'rocketmail.com',
  'sbcglobal.net',
  'tutanota.com',
  'verizon.net',
  'yahoo.com',
  'yandex.com',
  'ymail.com',
  'zoho.com',
];

/** The part after "@", lower-case; null when the address has none. */
export function emailDomain(email: string): string | null {
  const at = email.trim().lastIndexOf('@');
  if (at <= 0) return null;
  const domain = email
    .trim()
    .slice(at + 1)
    .toLowerCase();
  return domain.includes('.') ? domain : null;
}

export function isFreeEmailDomain(domain: string): boolean {
  const lower = domain.toLowerCase();
  return FREE_EMAIL_DOMAINS.some((free) => lower === free || lower.endsWith(`.${free}`));
}

/** True when `email` is at the company's domain or one of its subdomains (us.acme.com). */
export function emailMatchesDomain(email: string, companyDomain: string): boolean {
  const domain = emailDomain(email);
  const company = companyDomain.toLowerCase();
  return !!domain && (domain === company || domain.endsWith(`.${company}`));
}

/**
 * Whether the work email check is on for a company.
 * - `on`: workers at `emailDomain` can confirm themselves.
 * - `free_email`: the employer signed up with Gmail or similar; only approval works.
 * - `claimed`: another company already uses this domain; only approval works until
 *   BlueRise sorts it out.
 * - `email_off`: BlueRise has not switched on sending emails (no RESEND_API_KEY), so
 *   only approval works for every company for now.
 */
export type CompanyDomainStatus = 'on' | 'free_email' | 'claimed' | 'email_off';

export interface CompanyProfileFields {
  companyName: string;
  industry: string | null;
  companySize: CompanySize | null;
  website: string | null;
  /** Two-letter country code for the phone's calling code, e.g. "US" for +1. */
  phoneCountry: string | null;
  phone: string | null;
  city: string | null;
  /** US state code, e.g. "NJ". */
  state: string | null;
  about: string | null;
}

export interface EmployerCompany extends CompanyProfileFields {
  /** Give this to your workers; e.g. BR-7K3Q9M. */
  companyCode: string;
  emailDomain: string | null;
  domainStatus: CompanyDomainStatus;
  createdAt: string;
  updatedAt: string;
}

export type SaveCompanyRequest = CompanyProfileFields;

export type EmployerMemberStatus = 'active' | 'pending';
/** How the worker proved they work there. */
export type EmployerMemberMethod = 'work_email' | 'employer_approval';

/** A worker linked to (or asking to join) the logged-in employer's company. */
export interface EmployerMember {
  id: string;
  name: string;
  /** The email they log in to BlueRise with. */
  loginEmail: string;
  /** Their confirmed company email, when they used the work email check. */
  workEmail: string | null;
  status: EmployerMemberStatus;
  method: EmployerMemberMethod;
  requestedAt: string;
  confirmedAt: string | null;
}

/** What a worker sees after typing a company code, so they can check it is the right one. */
export interface CompanyLookup {
  companyCode: string;
  companyName: string;
  /**
   * When set, a company email ending in this domain can be confirmed. Null when the company
   * has no domain, or while BlueRise has email sending switched off.
   */
  emailDomain: string | null;
}

/** The logged-in worker's own link to an employer. */
export interface MyEmployerLink extends CompanyLookup {
  status: EmployerMemberStatus;
  method: EmployerMemberMethod;
  workEmail: string | null;
}

export interface CompanyCodeRequest {
  companyCode: string;
}

export interface WorkEmailRequest extends CompanyCodeRequest {
  workEmail: string;
}

export interface WorkEmailConfirmRequest extends WorkEmailRequest {
  /** The 6-digit code from the email. */
  code: string;
}

/** Codes from the work email check expire after this many minutes. */
export const WORK_EMAIL_CODE_MINUTES = 15;

/**
 * One of the employer's own approved people, with their whole saved resume. `resume` is
 * null when the person has not saved a resume yet. Load the photo from
 * `/employer/members/:id/resume/photo`.
 */
export interface EmployerMemberResume {
  memberId: string;
  name: string;
  resume: Record<string, unknown> | null;
  updatedAt: string | null;
  hasPhoto: boolean;
}

/**
 * A job seeker who is not an approved worker of any company, as employers see them in a
 * list: no name, contact details, city, links, photo or video.
 */
export interface JobSeekerSummary {
  id: string;
  title: string;
  years: string;
  category: string | null;
  positionType: string | null;
  /** A US state code, OUTSIDE_US, or ''. Never the city. */
  state: string;
  modes: string[];
  /** Skill names, at most JOB_SEEKER_SKILLS_SHOWN. */
  skills: string[];
  updatedAt: string;
}

export interface JobSeekerList {
  items: JobSeekerSummary[];
  total: number;
}

/** One job seeker's resume with the personal details taken out by the API. */
export interface JobSeekerDetail {
  id: string;
  resume: Record<string, unknown>;
  updatedAt: string;
  /** The logged-in employer's request for this person, if they made one. */
  request: EmployerCandidateRequest | null;
}

/** Most skills a job seeker list row shows. */
export const JOB_SEEKER_SKILLS_SHOWN = 6;

/** Most job seekers one list request returns. */
export const JOB_SEEKER_PAGE_MAX = 50;

/**
 * Candidate requests: an employer asks BlueRise for a job seeker they saw without personal
 * details. BlueRise admins handle each request themselves; the employer never gets the
 * job seeker's details from the API.
 */
export const CANDIDATE_REQUEST_STATUSES = [
  'new',
  'contacted',
  'placed',
  'closed',
] as const;
export type CandidateRequestStatus = (typeof CANDIDATE_REQUEST_STATUSES)[number];

export const CANDIDATE_NOTE_MAX = 1000;

export interface CandidateRequestBody {
  /** Optional: the job, start date, pay or anything BlueRise should know. */
  note?: string;
}

/** What the employer sees of their own request. */
export interface EmployerCandidateRequest {
  note: string;
  requestedAt: string;
}

/** Admin only: one request, with the real job seeker and the employer's contact details. */
export interface AdminCandidateRequest {
  id: string;
  status: CandidateRequestStatus;
  note: string;
  requestedAt: string;
  updatedAt: string;
  /** The login email of the employer who asked. */
  requestedByEmail: string;
  company: {
    name: string;
    phoneCountry: string | null;
    phone: string | null;
    website: string | null;
    city: string | null;
    state: string | null;
  };
  /** Null when the job seeker has since deleted their resume. */
  jobSeeker: {
    resumeId: string;
    name: string;
    email: string;
    phone: string;
    title: string;
  } | null;
}

export interface AdminCandidateRequestList {
  items: AdminCandidateRequest[];
  total: number;
}

export interface UpdateCandidateRequestBody {
  status: CandidateRequestStatus;
}

/** Admin only: a company, for the company filter of the saved resumes list. */
export interface AdminCompany {
  id: string;
  name: string;
  /** Approved workers. */
  people: number;
}
