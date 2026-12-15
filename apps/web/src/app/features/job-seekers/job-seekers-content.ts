/**
 * Job Seekers page copy. Submit Resume leads to the talent pool form; other tools are
 * described as intended service areas because they are not live on this site.
 */

export const SEEKERS_EYEBROW = 'For job seekers';

export const SEEKERS_HEADLINE = 'Meaningful employment, with support that lasts.';

export const SEEKERS_INTRO =
  'BlueRise Workforce believes work is more than employment—it is a pathway to dignity, stability, growth, and opportunity. This page is for people looking for meaningful work, career development, and support along the way.';

export const SEEKERS_EMPLOYMENT_TITLE = 'Meaningful employment';
export const SEEKERS_EMPLOYMENT_BODY =
  'Employment should open a path to dignity, stability, and growth—not a disconnected set of portals. BlueRise is designed to support people through work, career opportunity, and ongoing employee support.';

export const SEEKERS_CAREER_TITLE = 'Career development';
export const SEEKERS_CAREER_BODY =
  'Career resources and development matter after someone is hired as much as before. BlueRise is designed to support long-term career stability, growth, and the chance to reach full potential.';

export const SEEKERS_TRAINING_TITLE = 'Training and skills';
export const SEEKERS_TRAINING_BODY =
  'Skills development, career training, and job-readiness belong in the same workforce story as employment itself. BlueRise aspires to support training pathways that help people contribute, succeed, and thrive.';

export const SEEKERS_INCLUSION_TITLE = 'Inclusive employment pathways';
export const SEEKERS_INCLUSION_BODY =
  'Inclusion is a commitment. BlueRise supports accessible employment pathways for individuals with special needs, including those on the autism spectrum, and for neurodiverse talent.';

export const SEEKERS_SUPPORT_TITLE = 'Employee support';
export const SEEKERS_SUPPORT_BODY =
  'BlueRise is designed to give people one place to see employment, pay, benefits, hours, and documents—so support does not disappear after hiring.';

export const SEEKERS_AREAS_EYEBROW = 'Service areas';
export const SEEKERS_AREAS_TITLE =
  'Find Jobs, Career Resources, Training Programs, and Submit Resume';
export const SEEKERS_AREAS_BODY =
  'Join the BlueRise talent pool: tell us the work you do, when you can work, and upload your resume. When a local business needs someone like you, the BlueRise team will reach out. Job listings, career resources, and training programs are coming soon.';
export const SEEKERS_APPLY_HREF = '/job-seekers/apply';
export const SEEKERS_APPLY_CTA = 'Join the Talent Pool';
export const SEEKERS_RESUME_HREF = '/job-seekers/resume-builder';
export const SEEKERS_RESUME_CTA = 'Build Your Resume';

/** Areas with an href are live and link to the application form; the rest show "Coming soon". */
export const SEEKERS_AREAS: readonly { label: string; href?: string }[] = [
  { label: 'Find Jobs' },
  { label: 'Career Resources' },
  { label: 'Training Programs' },
  { label: 'Submit Resume', href: SEEKERS_APPLY_HREF },
] as const;

export const SEEKERS_CTA_TITLE = 'Talk with BlueRise Workforce';
export const SEEKERS_CTA_BODY =
  'If you want to ask about employment pathways, training, or workforce support, reach the team through Contact Us.';
export const SEEKERS_PRIMARY_CTA = 'Contact Us';
export const SEEKERS_PRIMARY_HREF = '/contact';
export const SEEKERS_SECONDARY_CTA = 'Read our inclusion commitment';
export const SEEKERS_SECONDARY_HREF = '/inclusion';

export const SEEKERS_SEO_TITLE = 'Job Seekers';
export const SEEKERS_SEO_DESCRIPTION =
  'BlueRise Workforce supports people seeking meaningful employment, career development, training, inclusive pathways, and employee support. Join the talent pool and submit your resume.';
