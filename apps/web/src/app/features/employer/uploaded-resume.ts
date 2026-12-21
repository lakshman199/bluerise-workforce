import type { ParsedResume } from '@bluerise/shared-types';

import {
  type Resume,
  blankResume,
} from '../job-seekers/resume-builder/resume-builder-data';
import {
  ResumeImport,
  parseBuilderResume,
} from '../job-seekers/resume-builder/resume-import';

/**
 * Turns an uploaded resume (its text and what Gemini read) into the BlueRise resume
 * layout, with the same rules the resume builder uses for an uploaded file. Uploaded
 * resumes have no photo or video, so both are switched off.
 */
export function resumeFromUpload(text: string, parsed: Partial<ParsedResume>): Resume {
  let source: ReturnType<typeof parseBuilderResume>;
  try {
    source = parseBuilderResume(text, parsed);
  } catch {
    // An odd Gemini answer should never hide the resume: fall back to the text alone.
    source = parseBuilderResume(text);
  }
  let id = 1;
  const resume = new ResumeImport().merge(blankResume(), source, () => id++);
  return { ...resume, showPhoto: false, showVideo: false, videoLink: '' };
}
