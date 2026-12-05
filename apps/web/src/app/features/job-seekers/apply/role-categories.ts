import { JOB_SEEKER_ROLES, type JobSeekerRole } from '@bluerise/shared-types';

/**
 * How the "Work you can do" jobs are grouped on the form. Display only: the API still
 * receives the same role values. To move a job, move its value between lists; every
 * role in JOB_SEEKER_ROLES must appear in exactly one category (a test checks this).
 */
export interface RoleCategory {
  key: string;
  label: string;
  roles: readonly JobSeekerRole[];
}

export const ROLE_CATEGORIES: readonly RoleCategory[] = [
  {
    key: 'food',
    label: 'Food and restaurant',
    roles: ['linecook', 'prep', 'dish', 'server', 'cashier', 'barista'],
  },
  {
    key: 'retail',
    label: 'Retail, delivery and warehouse',
    roles: ['retail', 'driver', 'warehouse'],
  },
  {
    key: 'cleaning',
    label: 'Cleaning and outdoor',
    roles: ['cleaner', 'carwash', 'landscape'],
  },
  {
    key: 'construction',
    label: 'Construction and trades',
    roles: ['painter', 'construction'],
  },
  {
    key: 'care',
    label: 'Care and beauty',
    roles: ['aide', 'beauty'],
  },
  {
    key: 'office',
    label: 'Office and other',
    roles: ['office', 'other'],
  },
] as const;

const ROLE_LABELS = new Map<string, string>(
  JOB_SEEKER_ROLES.map((r) => [r.value, r.label]),
);

export function roleLabel(value: string): string {
  return ROLE_LABELS.get(value) ?? value;
}
