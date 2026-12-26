import type { ParsedResume } from './parsed-resume';

/**
 * Resumes an employer uploads for their own people. The browser pulls the text out of each
 * PDF or Word file; the API has Gemini read it and keeps the text and the result. The
 * original file, photos and videos are not kept.
 */
export interface UploadResumeRequest {
  fileName: string;
  /** Text pulled out of the file in the browser. */
  text: string;
}

/** One uploaded resume in a list. */
export interface EmployerUploadSummary {
  id: string;
  fileName: string;
  name: string;
  email: string;
  phone: string;
  /** The most recent job title found. */
  title: string;
  city: string;
  uploadedAt: string;
  /** When the "your BlueRise profile is ready" email went out; null if it has not. */
  invitedAt: string | null;
  /** True once the person has saved their own BlueRise resume with this email. */
  profileComplete: boolean;
}

/**
 * What an upload answers. `replaced` is true when it updated a resume with that email;
 * `invitedNow` when this upload emailed the person their invitation.
 */
export interface UploadResumeResult extends EmployerUploadSummary {
  replaced: boolean;
  invitedNow: boolean;
}

export interface EmployerUploadList {
  items: EmployerUploadSummary[];
  total: number;
}

/** One uploaded resume in full. The website turns `text` + `parsed` into a resume. */
export interface EmployerUploadDetail {
  id: string;
  fileName: string;
  text: string;
  parsed: ParsedResume;
  uploadedAt: string;
  invitedAt: string | null;
  /** The person's own saved BlueRise resume, once they have made one; shown instead. */
  profile: UploadProfile | null;
}

/**
 * The BlueRise resume the person saved themselves (same shape as the resume builder's).
 * Its photo loads from `/employer/uploads/:id/photo` (admins: `/admin/resumes/:resumeId/photo`).
 */
export interface UploadProfile {
  resumeId: string;
  resume: Record<string, unknown>;
  updatedAt: string;
  hasPhoto: boolean;
}

/**
 * For a logged-in job seeker: the newest resume an employer uploaded with their verified
 * email, so the resume builder can start from it.
 */
export interface EmployerSharedResume {
  company: string;
  uploadedAt: string;
  text: string;
  parsed: ParsedResume;
}

/** Admin only: an uploaded resume with the company that uploaded it. */
export interface AdminUploadSummary extends EmployerUploadSummary {
  companyId: string;
  company: string;
}

export interface AdminUploadList {
  items: AdminUploadSummary[];
  total: number;
}

export interface AdminUploadDetail extends EmployerUploadDetail {
  company: string;
}

/** Admin only: a company, for the company filter. */
export interface AdminCompany {
  id: string;
  name: string;
  uploads: number;
}

/** Most uploaded resumes one list request returns. */
export const UPLOAD_PAGE_MAX = 50;

/** Most text one upload may carry, the same as the resume parser accepts. */
export const UPLOAD_TEXT_MAX = 40_000;
