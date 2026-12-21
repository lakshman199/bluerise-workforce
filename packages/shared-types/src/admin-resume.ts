/** Admin only: one saved resume in the list at /admin/resumes. */
export interface AdminResumeSummary {
  id: string;
  name: string;
  email: string;
  phone: string;
  title: string;
  /** "Jersey City, NJ" in the US; "Pune, India" elsewhere. */
  location: string;
  /** ISO country code such as "US", or null when the resume has no country. */
  country: string | null;
  /** A US state code, or null (other countries, or no state given). */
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

/** Filter for US resumes that have no state (saved before State was asked, or unrecognized). */
export const NO_STATE = 'NONE';

/** Admin only: how many saved resumes there are per country, for the globe. */
export interface AdminCountryCounts {
  /** Only countries with at least one resume, most first, as { country: "IN", count: 5 }. */
  countries: { country: string; count: number }[];
  noCountry: number;
  total: number;
}

/** Admin only: how many US resumes there are per state, for the US map. */
export interface AdminStateCounts {
  /** Only states with at least one resume, as { state: "NJ", count: 5 }. */
  states: { state: string; count: number }[];
  noState: number;
  total: number;
}

/** Admin only: how many resumes one country has per city (other countries have no map regions). */
export interface AdminCityCounts {
  /** Cities with at least one resume, most first, spelled as one of them typed it. */
  cities: { city: string; count: number }[];
  noCity: number;
  total: number;
}

/** Most cities the city counts return; the rest are in the list, under the country. */
export const ADMIN_CITY_MAX = 100;
