/** Admin only: one saved resume in the list at /admin/resumes. */
export interface AdminResumeSummary {
  id: string;
  name: string;
  email: string;
  phone: string;
  title: string;
  /** "Jersey City, NJ"; outside the US, the city as typed. */
  location: string;
  /** A US state code, OUTSIDE_US, or null when the resume has no state. */
  state: string | null;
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

/** Filter for resumes that have no state (saved before State was asked, or unrecognized). */
export const NO_STATE = 'NONE';

/** Admin only: how many saved resumes there are per state, for the map. */
export interface AdminStateCounts {
  /** Only states with at least one resume, as { state: "NJ", count: 5 }. */
  states: { state: string; count: number }[];
  outsideUs: number;
  noState: number;
  total: number;
}
