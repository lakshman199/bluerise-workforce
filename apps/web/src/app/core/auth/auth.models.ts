export type AccountType = 'employer' | 'job_seeker';

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  employer: 'Employer',
  job_seeker: 'Job seeker',
};

/** What we keep about a person in their Supabase user metadata. */
export interface AccountProfile {
  email: string;
  firstName: string;
  lastName: string;
  accountType: AccountType;
  companyName: string;
  /** Two-letter country code for the phone's calling code, e.g. "US" for +1. */
  phoneCountry: string;
  phone: string;
}

export interface SignUpInput {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  accountType: AccountType;
  companyName: string;
}

export interface ProfileUpdate {
  firstName: string;
  lastName: string;
  companyName: string;
  phoneCountry: string;
  phone: string;
}

export type AuthResult = { ok: true } | { ok: false; code: string; message: string };
