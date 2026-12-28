import type {
  JobSeekerCertification,
  JobSeekerDay,
  JobSeekerJobType,
  JobSeekerRole,
  JobSeekerShift,
  JobSeekerWorkStatus,
} from './job-seeker';

/**
 * Talent pool sign-ups (the Job Seekers "Join the talent pool" form), for BlueRise admins
 * and employers. The person agreed on the form that BlueRise may share their details and
 * resume with employers.
 */
export interface TalentPoolSummary {
  id: string;
  name: string;
  email: string | null;
  phone: string;
  city: string | null;
  stateProvince: string | null;
  country: string | null;
  roles: JobSeekerRole[];
  roleOther: string | null;
  workStatus: JobSeekerWorkStatus;
  jobType: JobSeekerJobType;
  /** True when a resume file was sent with the form; download it separately. */
  hasResume: boolean;
  submittedAt: string;
}

export interface TalentPoolList {
  items: TalentPoolSummary[];
  total: number;
}

/** One sign-up in full. */
export interface TalentPoolDetail extends TalentPoolSummary {
  titlePrefix: string | null;
  firstName: string;
  middleName: string | null;
  lastName: string;
  preferredName: string | null;
  addressLine1: string | null;
  addressLine2: string | null;
  postalCode: string;
  experienceYears: number | null;
  expectedHourlyPay: number | null;
  certifications: JobSeekerCertification[];
  certificationOther: string | null;
  languages: string | null;
  days: JobSeekerDay[];
  shifts: JobSeekerShift[];
  /** YYYY-MM-DD */
  earliestStart: string | null;
  travelMiles: number | null;
  hasCar: boolean | null;
  workAuthorized: boolean;
  resumeFileName: string | null;
}

/** Most talent pool sign-ups one list request returns. */
export const TALENT_POOL_PAGE_MAX = 50;
