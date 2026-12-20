import { JOB_SEEKER_SKILLS_SHOWN, type JobSeekerSummary } from '@bluerise/shared-types';

type Item = Record<string, unknown>;

/**
 * Builds the copy of a saved resume that employers may see for job seekers who are not
 * their own people. It is made field by field from an allow list, so anything new the
 * resume builder adds later stays hidden until it is added here on purpose.
 *
 * Left out: name, email, phone, city, LinkedIn, GitHub, portfolio, video, pitch, photo,
 * references and the places of jobs and schools. Free text (summary, job and achievement
 * descriptions) has email addresses, phone numbers, links and the person's own name
 * blanked out.
 */
export function anonymousResume(data: Item): Item {
  const hide = scrubber(data);
  return {
    title: text(data['title']),
    years: text(data['years']),
    state: text(data['state']).slice(0, 20),
    category: text(data['category']),
    positionType: text(data['positionType']),
    modes: strings(data['modes']),
    salaryUnit: data['salaryUnit'] === 'hour' ? 'hour' : 'year',
    salaryMin: text(data['salaryMin']),
    salaryMax: text(data['salaryMax']),
    relocate: data['relocate'] === true,
    summary: hide(text(data['summary'])),
    jobs: items(data['jobs']).map((j) => ({
      title: hide(text(j['title'])),
      company: hide(text(j['company'])),
      dates: text(j['dates']),
      desc: hide(text(j['desc'])),
    })),
    education: items(data['education']).map((e) => ({
      school: hide(text(e['school'])),
      degree: hide(text(e['degree'])),
      year: text(e['year']),
    })),
    skills: items(data['skills']).map((s) => ({
      name: hide(text(s['name'])),
      level: text(s['level']),
    })),
    showLevels: data['showLevels'] === true,
    achievements: items(data['achievements']).map((a) => ({
      title: hide(text(a['title'])),
      year: text(a['year']),
      desc: hide(text(a['desc'])),
    })),
    showPhoto: false,
    showVideo: false,
    showLogo: data['showLogo'] !== false,
  };
}

/** The list row for one job seeker, from the same allow list. */
export function jobSeekerSummary(row: {
  id: string;
  data: Item;
  category: string | null;
  positionType: string | null;
  updatedAt: Date;
}): JobSeekerSummary {
  const resume = anonymousResume(row.data);
  return {
    id: row.id,
    title: resume['title'] as string,
    years: resume['years'] as string,
    category: row.category,
    positionType: row.positionType,
    state: resume['state'] as string,
    modes: resume['modes'] as string[],
    skills: (resume['skills'] as { name: string }[])
      .map((s) => s.name)
      .filter(Boolean)
      .slice(0, JOB_SEEKER_SKILLS_SHOWN),
    updatedAt: row.updatedAt.toISOString(),
  };
}

const EMAIL = /[^\s@<>()]+@[^\s@<>()]+\.[a-z]{2,}/gi;
const LINK = /\b(?:https?:\/\/|www\.)\S+/gi;
/** Runs of digits and separators; blanked when they hold 7 or more digits. */
const NUMBER_RUN = /\+?\(?\d[\d\s().-]{5,}\d/g;
/** "2019 - 2023" is a year range, not a phone number. */
const YEAR_RANGE = /^(?:19|20)\d\d\s*[-.]\s*(?:19|20)\d\d$/;

/** Blanks contact details and the person's own first and last name in free text. */
export function scrubber(data: Item): (value: string) => string {
  const names = [text(data['first']), text(data['last'])]
    .flatMap((n) => n.split(/\s+/))
    .filter((n) => n.length >= 2)
    .map(escapeRegExp);
  const name = names.length
    ? new RegExp(`(?<![\\p{L}])(?:${names.join('|')})(?![\\p{L}])`, 'giu')
    : null;

  return (value) => {
    let out = value
      .replace(EMAIL, '[email hidden]')
      .replace(LINK, '[link hidden]')
      .replace(NUMBER_RUN, (run) =>
        (run.match(/\d/g) ?? []).length >= 7 && !YEAR_RANGE.test(run.trim())
          ? '[number hidden]'
          : run,
      );
    if (name) out = out.replace(name, '[name hidden]');
    return out;
  };
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function strings(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((v): v is string => typeof v === 'string').map((v) => v.trim())
    : [];
}

function items(value: unknown): Item[] {
  return Array.isArray(value)
    ? value.filter((v): v is Item => !!v && typeof v === 'object' && !Array.isArray(v))
    : [];
}
