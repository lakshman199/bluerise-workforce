/** Resume builder page copy. Form labels and options live in resume-builder-data.ts. */

/** Shown in the video section once a video is recorded or chosen. */
export const RESUME_MEDIA_NOT_SAVED =
  'Recorded videos are not saved to your account yet. Add a video link below to keep one on your resume.';
export const RESUME_PHOTO_SAVE_FAILED =
  'Your resume was saved, but the photo could not be.';
export const RESUME_PHOTO_LOAD_FAILED = 'Your saved photo could not be loaded.';
export const RESUME_SAVED_PHOTO_NOTE = 'Your saved photo';
/** The status badge next to Save resume. */
export const RESUME_STATUS_LOADING = 'Loading…';
export const RESUME_NOT_SAVED_YET = 'Not saved';
export const RESUME_UNSAVED_CHANGES = 'Unsaved changes';
export function resumeSavedStatus(time: string): string {
  return `Saved · ${time}`;
}
/** Who can see a saved resume: one short line, with the details behind "Learn more". */
export const RESUME_SHARED_NOTE = 'Employers on BlueRise can see your saved resume.';
export const RESUME_SHARED_DETAILS =
  'This includes your contact details, photo and video link, so employers and BlueRise staff can offer you work. Delete your saved resume at any time to stop sharing it.';
export const RESUME_DRAFT_BACK = 'Your resume is back. Press Save resume to keep it.';
/** Shown when the builder starts from a resume the person's employer uploaded. */
export function resumeFromEmployerNotice(company: string): string {
  const who = company.trim() || 'Your employer';
  return `${who} shared your resume with us, so we filled this in from it. Check the details, add your photo and 90-second pitch, then press Save resume.`;
}
export const RESUME_DELETE_CONFIRM =
  'Delete your saved resume? What is on the screen stays until you leave the page.';
export const RESUME_DELETED = 'Your saved resume was deleted.';
export const RESUME_LOAD_FAILED = 'Your saved resume could not be loaded.';
export const RESUME_SAVE_FAILED = 'Your resume could not be saved.';
export const RESUME_DELETE_FAILED = 'Your saved resume could not be deleted.';

export const RESUME_SEO_TITLE = 'Resume Builder';
export const RESUME_SEO_DESCRIPTION =
  'Build a BlueRise resume with a live preview: your experience, skills, a profile photo and a 90-second video introduction with a QR code.';
