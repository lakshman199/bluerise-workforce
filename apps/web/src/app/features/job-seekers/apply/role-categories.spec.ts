import { JOB_SEEKER_ROLES } from '@bluerise/shared-types';

import { ROLE_CATEGORIES, roleLabel } from './role-categories';

describe('ROLE_CATEGORIES', () => {
  it('puts every job in exactly one category', () => {
    const grouped = ROLE_CATEGORIES.flatMap((c) => c.roles);
    const all = JOB_SEEKER_ROLES.map((r) => r.value);

    expect(new Set(grouped).size).toBe(grouped.length);
    expect([...grouped].sort()).toEqual([...all].sort());
  });

  it('shows the same job names the API uses', () => {
    expect(roleLabel('dish')).toBe('Dishwasher');
    expect(roleLabel('driver')).toBe('Delivery driver');
  });
});
