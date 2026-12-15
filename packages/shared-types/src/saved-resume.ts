/** Largest saved resume the API accepts, as JSON text. Photos and videos are not included. */
export const SAVED_RESUME_MAX_BYTES = 100_000;

/** Largest profile photo the API stores. The website uploads the cropped 480 px JPEG. */
export const RESUME_PHOTO_MAX_BYTES = 2_000_000;

/**
 * A logged-in job seeker's saved resume builder answers. `resume` is the builder's own
 * shape; the API stores it as given and only checks that it is an object of a sane size.
 */
export interface SavedResume {
  resume: Record<string, unknown>;
  updatedAt: string;
  /** True when a profile photo is saved; load it from `/resumes/me/photo`. */
  hasPhoto: boolean;
}

export interface SaveResumeRequest {
  resume: Record<string, unknown>;
}
