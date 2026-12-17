/** Admin only: one saved resume in the list at /admin/resumes. */
export interface AdminResumeSummary {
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

export interface AdminResumeList {
  items: AdminResumeSummary[];
  total: number;
}

/** Admin only: one whole saved resume. Load its photo from `/admin/resumes/:id/photo`. */
export interface AdminResumeDetail {
  id: string;
  resume: Record<string, unknown>;
  updatedAt: string;
  hasPhoto: boolean;
}

/** Most resumes one list request returns. */
export const ADMIN_RESUME_PAGE_MAX = 50;
