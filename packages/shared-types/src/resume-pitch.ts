/** Longest resume summary the website may send for a pitch, in characters. */
export const RESUME_PITCH_DETAILS_MAX = 8000;

/**
 * A request to write a 90-second spoken pitch from a job seeker's resume builder answers.
 * `details` is a plain-text summary of sections 1 to 8, without email, phone, links or
 * references. Nothing in it is stored.
 */
export interface ResumePitchRequest {
  details: string;
  consent: boolean;
}

/** The written pitch. `aiModel` names the model that wrote it, so the page can say so. */
export interface ResumePitch {
  script: string;
  words: number;
  aiModel: string;
}
