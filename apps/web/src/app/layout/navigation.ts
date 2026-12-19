import {
  SEEKERS_APPLY_CTA,
  SEEKERS_APPLY_HREF,
  SEEKERS_RESUME_CTA,
  SEEKERS_RESUME_HREF,
} from '../features/job-seekers/job-seekers-content';
export interface NavItem {
  label: string;
  path: string;
  /** Match the path exactly. */
  exact?: boolean;
}

export interface FooterColumn {
  heading: string;
  items: readonly NavItem[];
}

type PrimaryItem = NavItem | { label: string; children: readonly NavItem[] };
export const PRIMARY_NAV: readonly PrimaryItem[] = [
  { label: 'Home', path: '/', exact: true },
  { label: 'About Us', path: '/about' },
  { label: 'Pricing', path: '/cost-calculator' },
  { label: 'Employers', path: '/employers' },
  { label: 'Job Seekers', path: '/job-seekers', exact: true },
  {
    label: 'Services',
    children: [
      { label: SEEKERS_APPLY_CTA, path: SEEKERS_APPLY_HREF },
      { label: SEEKERS_RESUME_CTA, path: SEEKERS_RESUME_HREF },
    ],
  },
  { label: 'Careers', path: '/careers' },
] as const;

export const FOOTER_COLUMNS: readonly FooterColumn[] = [
  {
    heading: 'Company',
    items: [
      { label: 'About Us', path: '/about' },
      { label: 'Industries We Serve', path: '/industries' },
      { label: 'Resources', path: '/resources' },
      { label: 'Inclusion', path: '/inclusion' },
      { label: 'Contact Us', path: '/contact' },
    ],
  },
  {
    heading: 'Employers',
    items: [
      { label: 'Employers', path: '/employers' },
      { label: 'Our Solutions', path: '/our-solutions' },
      { label: 'Benefits', path: '/benefits' },
    ],
  },
  {
    heading: 'Job Seekers',
    items: [{ label: 'Job Seekers', path: '/job-seekers' }],
  },
] as const;

export type SocialNetwork = 'linkedin' | 'facebook' | 'instagram';

export interface SocialProfile {
  id: SocialNetwork;
  label: string;
  /**
   * Official BlueRise profile URL. `null` until a verified account is confirmed.
   * Do not invent placeholders.
   */
  href: string | null;
}

export const SOCIAL_PROFILES: readonly SocialProfile[] = [
  { id: 'linkedin', label: 'LinkedIn', href: null },
  { id: 'facebook', label: 'Facebook', href: null },
  { id: 'instagram', label: 'Instagram', href: null },
] as const;

export const VERIFIED_SOCIAL_PROFILES = SOCIAL_PROFILES.filter(
  (profile): profile is SocialProfile & { href: string } => Boolean(profile.href),
);

export const SOCIAL_CONNECT_LABEL = 'Connect with us';

/** Verified public contact. The only address published until a phone and street address are confirmed. */
export const PUBLIC_CONTACT_EMAIL = 'info@blueriseworkforce.com';

/** Content-site utility-bar motto. Distinct from the brand line on the home hero. */
export const PUBLIC_MOTTO =
  'Empowering People. Enabling Opportunity. Transforming Futures.';
