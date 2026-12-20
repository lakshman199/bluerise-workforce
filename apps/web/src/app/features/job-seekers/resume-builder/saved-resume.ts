import {
  US_COUNTRY,
  isCountryCode,
  splitUsLocation,
  usStateName,
} from '@bluerise/shared-types';

import {
  type Resume,
  type ResumeAchievement,
  type ResumeEducation,
  type ResumeJob,
  type ResumeReference,
  type ResumeSkill,
  SKILL_LEVELS,
  WORK_MODES,
  blankResume,
} from './resume-builder-data';

type Item = Record<string, unknown>;

/**
 * Turns a saved resume back into the builder's shape. Anything missing, unknown or of the
 * wrong type falls back to the blank value, so an older or damaged saved copy can never
 * break the page.
 */
export function resumeFromSaved(saved: unknown): Resume {
  const blank = blankResume();
  const data: Item = isItem(saved) ? saved : {};
  const resume = { ...blank } as Record<keyof Resume, unknown>;

  for (const key of Object.keys(blank) as (keyof Resume)[]) {
    const value = data[key];
    if (typeof blank[key] === 'string' && typeof value === 'string') resume[key] = value;
    if (typeof blank[key] === 'boolean' && typeof value === 'boolean')
      resume[key] = value;
  }

  const r = resume as Resume;
  // Older resumes may say "OUTSIDE_US" here; the person now picks their country instead.
  if (!usStateName(r.state)) r.state = '';
  if (!isCountryCode(r.country)) r.country = '';
  // Resumes saved before City and State were separate have one "location" text instead.
  const location = data['location'];
  if (!r.city && !r.state && typeof location === 'string' && location.trim()) {
    const split = splitUsLocation(location);
    r.city = split.city;
    r.state = split.state;
  }
  // Saved before Country was asked: a US state means the US.
  if (!r.country && r.state) r.country = US_COUNTRY;
  if (r.country !== US_COUNTRY) r.state = '';
  if (data['salaryUnit'] !== 'hour' && data['salaryUnit'] !== 'year') {
    r.salaryUnit = blank.salaryUnit;
  }
  r.modes = WORK_MODES.filter((m) => strings(data['modes']).includes(m));
  r.skills = items(data['skills']).flatMap((s): ResumeSkill[] => {
    const name = text(s['name']);
    if (!name) return [];
    const level = SKILL_LEVELS.find((l) => l === s['level']) ?? 'Intermediate';
    return [{ name, level }];
  });
  if (Array.isArray(data['jobs'])) {
    r.jobs = items(data['jobs']).map((j, i): ResumeJob => ({
      id: i + 1,
      title: text(j['title']),
      company: text(j['company']),
      place: text(j['place']),
      dates: text(j['dates']),
      desc: text(j['desc']),
    }));
  }
  if (Array.isArray(data['education'])) {
    r.education = items(data['education']).map((e, i): ResumeEducation => ({
      id: i + 1,
      school: text(e['school']),
      degree: text(e['degree']),
      place: text(e['place']),
      year: text(e['year']),
    }));
  }
  r.achievements = items(data['achievements']).map((a, i): ResumeAchievement => ({
    id: i + 1,
    title: text(a['title']),
    year: text(a['year']),
    desc: text(a['desc']),
  }));
  r.references = items(data['references']).map((ref, i): ResumeReference => ({
    id: i + 1,
    name: text(ref['name']),
    role: text(ref['role']),
    company: text(ref['company']),
    contact: text(ref['contact']),
  }));
  return r;
}

function isItem(value: unknown): value is Item {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function items(value: unknown): Item[] {
  return Array.isArray(value) ? value.filter(isItem) : [];
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v) => typeof v === 'string') : [];
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : '';
}
