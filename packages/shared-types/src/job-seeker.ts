/**
 * Job seeker (talent pool) applications collected from /job-seekers/apply.
 *
 * The option lists are shared by the web form and the API validation so they cannot drift.
 * Values are stored; labels are what people see.
 */

export const JOB_SEEKER_WORK_STATUSES = [
  { value: 'looking', label: 'Looking for work' },
  { value: 'open', label: 'Working, open to more' },
] as const;

export const JOB_SEEKER_ROLES = [
  { value: 'linecook', label: 'Line cook / chef' },
  { value: 'prep', label: 'Prep cook' },
  { value: 'dish', label: 'Dishwasher' },
  { value: 'server', label: 'Server / waiter' },
  { value: 'cashier', label: 'Host / cashier' },
  { value: 'barista', label: 'Barista' },
  { value: 'driver', label: 'Delivery driver' },
  { value: 'retail', label: 'Retail / stock' },
  { value: 'cleaner', label: 'Cleaner / janitorial' },
  { value: 'painter', label: 'Painter' },
  { value: 'construction', label: 'Construction helper' },
  { value: 'landscape', label: 'Landscaping / snow removal' },
  { value: 'warehouse', label: 'Warehouse' },
  { value: 'carwash', label: 'Car wash' },
  { value: 'beauty', label: 'Nail / beauty tech' },
  { value: 'aide', label: 'Healthcare aide' },
  { value: 'office', label: 'Office / admin' },
  { value: 'other', label: 'Other' },
] as const;

export const JOB_SEEKER_CERTIFICATIONS = [
  { value: 'food', label: 'Food handler / ServSafe' },
  { value: 'osha', label: 'OSHA 10' },
  { value: 'license', label: 'Driver’s license' },
  { value: 'cpr', label: 'CPR / First aid' },
  { value: 'forklift', label: 'Forklift' },
] as const;

export const JOB_SEEKER_DAYS = [
  { value: 'mon', label: 'Mon' },
  { value: 'tue', label: 'Tue' },
  { value: 'wed', label: 'Wed' },
  { value: 'thu', label: 'Thu' },
  { value: 'fri', label: 'Fri' },
  { value: 'sat', label: 'Sat' },
  { value: 'sun', label: 'Sun' },
] as const;

export const JOB_SEEKER_SHIFTS = [
  { value: 'morning', label: 'Morning' },
  { value: 'afternoon', label: 'Afternoon' },
  { value: 'evening', label: 'Evening' },
  { value: 'overnight', label: 'Overnight' },
] as const;

export const JOB_SEEKER_JOB_TYPES = [
  { value: 'full', label: 'Full-time' },
  { value: 'part', label: 'Part-time' },
  { value: 'either', label: 'Either' },
] as const;

export const JOB_SEEKER_TRAVEL_MILES = [
  { value: 5, label: 'Up to 5 miles' },
  { value: 10, label: 'Up to 10 miles' },
  { value: 20, label: 'Up to 20 miles' },
  { value: 30, label: '30+ miles' },
] as const;

export type JobSeekerWorkStatus = (typeof JOB_SEEKER_WORK_STATUSES)[number]['value'];
export type JobSeekerRole = (typeof JOB_SEEKER_ROLES)[number]['value'];
export type JobSeekerCertification = (typeof JOB_SEEKER_CERTIFICATIONS)[number]['value'];
export type JobSeekerDay = (typeof JOB_SEEKER_DAYS)[number]['value'];
export type JobSeekerShift = (typeof JOB_SEEKER_SHIFTS)[number]['value'];
export type JobSeekerJobType = (typeof JOB_SEEKER_JOB_TYPES)[number]['value'];
export type JobSeekerTravelMiles = (typeof JOB_SEEKER_TRAVEL_MILES)[number]['value'];

export const JOB_SEEKER_SUBMISSION_STATUSES = ['received'] as const;
export type JobSeekerSubmissionStatus = (typeof JOB_SEEKER_SUBMISSION_STATUSES)[number];

/**
 * Resume upload limits. 4 MB keeps uploads under the request size the hosting proxy
 * accepts. PDF and Word only.
 */
export const RESUME_MAX_BYTES = 4 * 1024 * 1024;
export const RESUME_ALLOWED_EXTENSIONS = ['.pdf', '.doc', '.docx'] as const;
export const RESUME_ALLOWED_MIME_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
] as const;

/** The JSON part of the multipart request. The resume travels as a separate file part. */
export function validPostalCode(value: unknown, country: unknown): boolean {
  if (typeof value !== 'string' || typeof country !== 'string') return false;
  if (/^(US|USA|United States(?: of America)?)$/i.test(country.trim()))
    return /^\d{5}(-\d{4})?$/.test(value);
  if (/^(IN|India)$/i.test(country.trim())) return /^[1-9]\d{5}$/.test(value);
  return /^[\p{L}\d][\p{L}\d -]{0,18}[\p{L}\d]$/u.test(value);
}

export const JOB_SEEKER_PREFIXES = ['Mr.', 'Mrs.', 'Miss', 'Ms.', 'Mx.', 'Dr.'] as const;
export type JobSeekerPrefix = (typeof JOB_SEEKER_PREFIXES)[number];

export interface CreateJobSeekerRequest {
  titlePrefix?: JobSeekerPrefix;
  middleName?: string;
  preferredName?: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  stateProvince: string;
  country: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  postalCode: string;
  workStatus: JobSeekerWorkStatus;
  roles: JobSeekerRole[];
  roleOther?: string;
  experienceYears?: number;
  expectedHourlyPay?: number;
  /** Not asked on the form since Dec 2026; kept optional for future use. */
  certifications?: JobSeekerCertification[];
  certificationOther?: string;
  languages?: string;
  /** Not asked on the form since Dec 2026; kept optional for future use. */
  days?: JobSeekerDay[];
  shifts?: JobSeekerShift[];
  jobType: JobSeekerJobType;
  /** YYYY-MM-DD */
  earliestStart?: string;
  travelMiles?: JobSeekerTravelMiles;
  hasCar?: boolean;
  workAuthorized: boolean;
  consent: boolean;
}

export interface JobSeekerSubmissionReceipt {
  id: string;
  receivedAt: string;
  stored: true;
  resumeStored: boolean;
}
