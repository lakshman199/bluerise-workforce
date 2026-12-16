/** Staff only: one saved resume in the list at /staff/resumes. */
export interface StaffResumeSummary {
  id: string;
  name: string;
  email: string;
  phone: string;
  title: string;
  category: string | null;
  positionType: string | null;
  videoLink: string;
  hasPhoto: boolean;
  updatedAt: string;
}

export interface StaffResumeList {
  items: StaffResumeSummary[];
  total: number;
}

/** Staff only: one whole saved resume. Load its photo from `/staff/resumes/:id/photo`. */
export interface StaffResumeDetail {
  id: string;
  resume: Record<string, unknown>;
  updatedAt: string;
  hasPhoto: boolean;
}

/** Most resumes one list request returns. */
export const STAFF_RESUME_PAGE_MAX = 50;
