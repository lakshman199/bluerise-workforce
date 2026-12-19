export const HERO_EYEBROW = 'BlueRise Workforce';

export const HERO_HEADLINE_PRIMARY = 'Workforce Management,';
export const HERO_HEADLINE_ACCENT = 'Made Simple.';

export const HERO_LEAD =
  'BlueRise helps businesses hire, support, and manage their workforce while helping job seekers connect with meaningful opportunities.';

export const HERO_PRIMARY_CTA = 'See How BlueRise Works';
export const HERO_PRIMARY_HREF = '#how-it-works';
export const HERO_SECONDARY_CTA = 'Talk to Our Team';
export const HERO_SECONDARY_HREF = '/contact';

export const HERO_SCENE_ALT =
  'BlueRise helps small businesses simplify hiring, payroll, benefits, timekeeping and workforce support.';

export const HERO_SCENE_FRAMES = [
  '/images/hero/bluerise-chaos-start-clean.webp',
  '/images/hero/bluerise-float-motion-clean.webp',
  '/images/hero/bluerise-peak-action-clean.webp',
  '/images/hero/bluerise-calm-finish-clean.webp',
] as const;

export type HeroServiceCardId =
  'hiring' | 'payroll' | 'benefits' | 'timekeeping' | 'support';

export interface HeroServiceCard {
  id: HeroServiceCardId;
  label: string;
}

export const HERO_SERVICE_CARDS: readonly HeroServiceCard[] = [
  { id: 'hiring', label: 'Hiring' },
  { id: 'payroll', label: 'Payroll' },
  { id: 'benefits', label: 'Benefits' },
  { id: 'timekeeping', label: 'Timekeeping' },
  { id: 'support', label: 'Support' },
] as const;

export const GLANCE_HEADLINE_LEAD = 'One Connected';
export const GLANCE_HEADLINE_ACCENT = 'Workforce Experience';

export const GLANCE_INTRO =
  'BlueRise brings hiring, workforce support, and employee services together in one place.';

export type GlanceCardId = 'hire' | 'operations' | 'support';

export type GlanceCardIcon = 'people' | 'workforce' | 'headset';

export interface GlanceCard {
  id: GlanceCardId;
  icon: GlanceCardIcon;
  title: string;
  body: string;
  href: '/employers' | '/our-solutions' | '/benefits';
}

export const GLANCE_CARDS: readonly GlanceCard[] = [
  {
    id: 'hire',
    icon: 'people',
    title: 'Hire with Confidence',
    body: 'Connect with candidates and simplify recruiting.',
    href: '/employers',
  },
  {
    id: 'operations',
    icon: 'workforce',
    title: 'Manage with Clarity',
    body: 'Support payroll, benefits, time, and workforce operations.',
    href: '/our-solutions',
  },
  {
    id: 'support',
    icon: 'headset',
    title: 'Support Your People',
    body: 'Give employees access to the resources and support they need to succeed.',
    href: '/benefits',
  },
] as const;

export const AUDIENCES = [
  {
    title: 'For Employers',
    body: 'Reduce hiring friction, improve workforce coordination, and get practical support as your business grows.',
    cta: 'Explore Employer Solutions',
    href: '/employers',
  },
  {
    title: 'For Job Seekers',
    body: 'Build your profile, create a resume, join the talent pool, and connect with relevant opportunities.',
    cta: 'Explore Job Seeker Services',
    href: '/job-seekers',
  },
] as const;

export const HOW_IT_WORKS_STEPS = [
  {
    title: 'Connect',
    body: 'Employers share workforce needs. Job seekers create profiles and share their experience.',
  },
  {
    title: 'Match',
    body: 'BlueRise helps connect the right people with relevant opportunities and services.',
  },
  {
    title: 'Support',
    body: 'BlueRise continues helping with workforce needs, career development, and employee support.',
  },
] as const;

export const TRUST_LEAD =
  'BlueRise is built around a simple idea: businesses need reliable people, and people need better access to opportunity and support.';
export const CLOSE_LEAD =
  'Spend less time managing workforce complexity and more time growing your business or career.';
