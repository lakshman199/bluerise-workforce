/**
 * About Us copy for the public marketing site.
 *
 * Homepage-only exports (`ABOUT_HOME_*`) stay stable so the home page is not
 * affected by this refresh. Nothing here invents history, people, offices,
 * awards, or counts. The team visual is AI-generated artwork, not a photo of
 * BlueRise employees.
 */

export const ABOUT_STORY = [
  'BlueRise was created to make hiring and workforce support simpler for both employers and job seekers. Employers often spend too much time searching for reliable candidates, while job seekers repeat the same information across different applications without knowing where the right opportunity may come from.',
  'BlueRise brings those two sides together. Job seekers can create a profile, upload or build a resume, share their work preferences, and join a talent pool. Employers can use BlueRise to reach candidates, improve hiring efficiency, and access workforce support when they need it.',
  'Our goal is to build a transparent workforce platform where job seekers can access opportunities without unnecessary barriers and employers can get practical hiring support without complicated processes.',
] as const;

export const ABOUT_SOLUTIONS = [
  'For job seekers, BlueRise reduces the friction of applying repeatedly by creating one structured profile that can be used to connect with relevant employers.',
  'For employers, BlueRise helps reduce sourcing time, organize candidate information, and provide access to recruiting and workforce services.',
] as const;

export const ABOUT_MODEL = [
  'Job seekers can use core services such as joining the Talent Pool and building a resume. Employers can access recruiting, candidate matching, workforce support, and future premium tools.',
  'BlueRise primarily earns revenue from employer services. Core job-seeker access is intended to remain free wherever possible. If any optional paid service is introduced, pricing should be shown clearly before the user chooses it.',
] as const;

export const ABOUT_HOME_INTRO =
  'BlueRise Workforce believes work is more than employment — it is a pathway to dignity, stability, growth, and opportunity.';

export const ABOUT_HERO_IMAGE = {
  src: '/images/about/bluerise-team-collaboration.webp',
  width: 1672,
  height: 941,
  alt: 'Illustration of a professional team collaborating in a BlueRise-branded workspace.',
} as const;

// Shared with the Support Assistant.
export const ABOUT_MISSION =
  'Help businesses build stronger workforces through practical support, better employee experiences, and meaningful opportunities.';

export const ABOUT_VISION =
  'A future where growing businesses and their people have the tools and support they need to succeed together.';

export const TALENT_HEADLINE_LEAD = 'Where Talent';
export const TALENT_HEADLINE_ACCENT = 'Meets Purpose.';
export const TALENT_HEADING = `${TALENT_HEADLINE_LEAD} ${TALENT_HEADLINE_ACCENT}`;

export const TALENT_INTRO =
  'We connect business needs with workforce opportunity—helping employers grow while supporting the people behind that growth.';

export type TalentIdeaIcon = 'opportunity' | 'support' | 'partnership';

export interface TalentIdea {
  readonly id: TalentIdeaIcon;
  readonly title: string;
  readonly body: string;
  readonly icon: TalentIdeaIcon;
}

export const TALENT_IDEAS: readonly TalentIdea[] = [
  {
    id: 'opportunity',
    title: 'Opportunity',
    body: 'Create meaningful paths to work and growth.',
    icon: 'opportunity',
  },
  {
    id: 'support',
    title: 'Support',
    body: 'Help employees succeed beyond the first day.',
    icon: 'support',
  },
  {
    id: 'partnership',
    title: 'Partnership',
    body: 'Work alongside businesses as their workforce needs evolve.',
    icon: 'partnership',
  },
] as const;

/** Titles only; kept for the unused talent-card checklist fallback. */
export const TALENT_THEMES: readonly string[] = TALENT_IDEAS.map((item) => item.title);

export const ABOUT_HOME_CTA = 'Learn More About BlueRise';
export const ABOUT_HOME_CTA_HREF = '/about';

export const ABOUT_SEO_TITLE = 'About Us';
export const ABOUT_SEO_DESCRIPTION =
  'BlueRise was created to make hiring and workforce support simpler for both employers and job seekers.';
