import {
  JOB_SEEKER_CERTIFICATIONS,
  JOB_SEEKER_DAYS,
  JOB_SEEKER_JOB_TYPES,
  JOB_SEEKER_ROLES,
  JOB_SEEKER_SHIFTS,
  JOB_SEEKER_WORK_STATUSES,
} from '@bluerise/shared-types';

type Option = { readonly value: string | number; readonly label: string };

function labelsOf(options: readonly Option[], values: readonly (string | number)[]) {
  return values.map((v) => options.find((o) => o.value === v)?.label ?? String(v));
}

/** "Warehouse, Painter, Other: Welder" */
export function rolesLabel(roles: readonly string[], other: string | null): string {
  const names = labelsOf(JOB_SEEKER_ROLES, roles).map((name, i) =>
    roles[i] === 'other' && other ? `Other: ${other}` : name,
  );
  return names.join(', ');
}

export function workStatusLabel(value: string): string {
  return labelsOf(JOB_SEEKER_WORK_STATUSES, [value])[0] ?? value;
}

export function jobTypeLabel(value: string): string {
  return labelsOf(JOB_SEEKER_JOB_TYPES, [value])[0] ?? value;
}

export function certificationsLabel(values: readonly string[], other: string | null) {
  return [...labelsOf(JOB_SEEKER_CERTIFICATIONS, values), ...(other ? [other] : [])].join(
    ', ',
  );
}

export function daysLabel(values: readonly string[]): string {
  return labelsOf(JOB_SEEKER_DAYS, values).join(', ');
}

export function shiftsLabel(values: readonly string[]): string {
  return labelsOf(JOB_SEEKER_SHIFTS, values).join(', ');
}

/** "Newark, NJ, United States" without empty parts. */
export function placeLabel(...parts: (string | null)[]): string {
  return parts
    .map((p) => p?.trim() ?? '')
    .filter(Boolean)
    .join(', ');
}
