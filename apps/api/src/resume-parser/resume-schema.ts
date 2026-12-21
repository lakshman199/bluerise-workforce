import { parsePhoneNumberFromString } from 'libphonenumber-js/max';
import { z } from 'zod';

const field = z.string().trim().max(300).nullable();
const list = z.array(z.string().trim().max(200)).max(150);
const bullets = z.array(z.string().trim().max(1500)).max(50);
const period = { startDate: field, endDate: field };

// One schema for the model's structured output and our independent runtime check.
export const resumeSchema = z.strictObject({
  titlePrefix: field,
  firstName: field,
  middleName: field,
  lastName: field,
  preferredName: field,
  phone: field,
  email: field,
  addressLine1: field,
  addressLine2: field,
  city: field,
  stateProvince: field,
  postalCode: field,
  country: field,
  professionalSummary: z.string().trim().max(5000).nullable(),
  workExperience: z
    .array(
      z.strictObject({
        jobTitle: field,
        employer: field,
        location: field,
        ...period,
        current: z.boolean().nullable(),
        bullets,
      }),
    )
    .max(50),
  education: z
    .array(
      z.strictObject({
        institution: field,
        degree: field,
        fieldOfStudy: field,
        location: field,
        ...period,
        gpa: field,
      }),
    )
    .max(30),
  technicalSkills: list,
  spokenLanguages: list,
  projects: z
    .array(
      z.strictObject({
        name: field,
        technologies: list,
        description: z.string().trim().max(3000).nullable(),
        bullets,
        link: field,
      }),
    )
    .max(50),
  certifications: z
    .array(z.strictObject({ name: field, issuer: field, date: field }))
    .max(50),
  websites: list,
  github: field,
  linkedin: field,
});
export type ParsedResume = z.infer<typeof resumeSchema>;
export const responseSchema = z.toJSONSchema(resumeSchema, {
  target: 'draft-7',
  io: 'input',
  // Keep generation constraints small. Enforce size limits locally after parsing.
  override: ({ jsonSchema }) => {
    delete jsonSchema.maxLength;
    delete jsonSchema.maxItems;
  },
});
delete responseSchema.$schema;

function unique<T>(items: T[], key: (item: T) => string = JSON.stringify) {
  const seen = new Set<string>();
  return items.filter((item) => {
    const id = key(item).toLowerCase().replace(/\s+/g, ' ').trim();
    if (!id || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}
const strings = (items: string[]) => unique(items.filter(Boolean), (s) => s);

function date(value: string | null) {
  if (!value) return null;
  if (/^\d{4}$/.test(value) || z.iso.date().safeParse(value).success) return value;
  const ym = /^(\d{4})[-/](0?[1-9]|1[0-2])$/.exec(value);
  if (ym) return ym[1] + '-' + ym[2]!.padStart(2, '0');
  const my = /^(0?[1-9]|1[0-2])\/(\d{4})$/.exec(value);
  if (my) return my[2] + '-' + my[1]!.padStart(2, '0');
  const named = /^([a-z]+)\.? +(\d{4})$/i.exec(value);
  if (!named) return null;
  const month =
    'january february march april may june july august september october november december'
      .split(' ')
      .findIndex((m) => [m, m.slice(0, 3)].includes(named[1]!.toLowerCase()));
  return month < 0 ? null : named[2] + '-' + String(month + 1).padStart(2, '0');
}

function dates<T extends { startDate: string | null; endDate: string | null }>(item: T) {
  item.startDate = date(item.startDate);
  item.endDate = date(item.endDate);
  if (item.startDate && item.endDate) {
    const length = Math.min(item.startDate.length, item.endDate.length);
    if (item.startDate.slice(0, length) > item.endDate.slice(0, length))
      item.startDate = item.endDate = null;
  }
  return item;
}

function link(value: string | null, source: string, domain?: string) {
  if (!value || /^(?!https?:)[a-z][\w+.-]*:/i.test(value)) return null;
  const printed = value.replace(/^https?:\/\//i, '').replace(/\/$/, '');
  if (!source.includes(printed)) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : 'https://' + value);
    if (url.username || url.password || !url.hostname.includes('.') || /\s/.test(value))
      return null;
    if (domain && url.hostname.replace(/^www\./, '') !== domain) return null;
    return url.href;
  } catch {
    return null;
  }
}

function phone(value: string | null, source: string) {
  if (!value || !/^\+?[\d .()-]+$/.test(value)) return null;
  const digits = value.replace(/\D/g, '');
  if (!source.replace(/[ .()-]/g, '').includes(digits)) return null;
  if (value.startsWith('+')) {
    const number = parsePhoneNumberFromString(value);
    return number?.isValid() ? number.number : null;
  }
  // Do not introduce a calling code when the resume didn't specify one.
  return /^\d{7,15}$/.test(digits) && !/^(\d)\1+$/.test(digits) ? digits : null;
}

// Accept only recognized human languages from an explicit language section.
// A programming list mislabeled "Languages" cannot supply spoken-language evidence.
const languages = new Set<string>();
const display = new Intl.DisplayNames(['en'], { type: 'language', fallback: 'none' });
for (const a of 'abcdefghijklmnopqrstuvwxyz') {
  for (const b of 'abcdefghijklmnopqrstuvwxyz') {
    const name = display.of(a + b);
    if (name) languages.add(name.toLowerCase());
  }
}
for (const name of ['mandarin', 'cantonese', 'filipino', 'haitian creole'])
  languages.add(name);

function spokenEvidence(source: string) {
  const lines: string[] = [];
  let reading = false;
  for (const line of source.split(/\r?\n/)) {
    const heading =
      /^\s*(?:spoken languages|human languages|languages spoken|language proficiency|languages)\s*(?::\s*(.*))?$/i.exec(
        line,
      );
    if (heading) reading = true;
    if (!reading) continue;
    const content = heading ? heading[1] : line.trim();
    if (!content) continue;
    if (
      /\b(?:python|java|javascript|sql|typescript|ruby|rust|go|html|css|swift)\b|c\+\+|c#/i.test(
        content,
      ) ||
      (!heading &&
        content.includes(':') &&
        !languages.has(content.split(':')[0]!.toLowerCase()))
    ) {
      reading = false;
      continue;
    }
    const row = content.toLowerCase();
    if (
      !row.split(/[,;|•/]/).some((part) =>
        languages.has(
          part
            .trim()
            .split(/\s*[:(–—-]/)[0]!
            .trim(),
        ),
      )
    ) {
      reading = false;
      continue;
    }
    lines.push(row);
  }
  return lines.join('\n');
}

export function validateResume(raw: string, source: string): ParsedResume {
  const data = resumeSchema.parse(
    JSON.parse(raw, (_key, value: unknown) =>
      typeof value === 'string' && !value.trim() ? null : value,
    ),
  );
  const lowerSource = source.toLowerCase();
  const contains = (value: string) => lowerSource.includes(value.toLowerCase());
  data.email =
    data.email && z.email().safeParse(data.email).success && contains(data.email)
      ? data.email
      : null;
  data.phone = phone(data.phone, source);
  for (const key of [
    'titlePrefix',
    'firstName',
    'middleName',
    'lastName',
    'preferredName',
    'addressLine1',
    'addressLine2',
    'city',
    'stateProvince',
    'postalCode',
    'country',
  ] as const) {
    const value = data[key];
    if (value && !contains(value)) data[key] = null;
  }
  data.github = link(data.github, source, 'github.com');
  data.linkedin = link(data.linkedin, source, 'linkedin.com');
  data.websites = strings(
    data.websites.map((x) => link(x, source)).filter((x) => x !== null),
  );
  data.workExperience = unique(
    data.workExperience
      .filter((x) => x.jobTitle || x.employer)
      .map((x) => {
        if (x.current) x.endDate = null;
        x.bullets = strings(x.bullets);
        return dates(x);
      }),
    (x) => JSON.stringify([x.jobTitle, x.employer, x.startDate, x.endDate]),
  );
  data.education = unique(
    data.education.filter((x) => x.institution || x.degree).map(dates),
  );
  data.technicalSkills = strings(data.technicalSkills);
  const evidence = spokenEvidence(source);
  data.spokenLanguages = strings(data.spokenLanguages).filter(
    (x) => languages.has(x.toLowerCase()) && evidence.includes(x.toLowerCase()),
  );
  data.projects = unique(
    data.projects
      .filter((x) => x.name)
      .map((x) => ({
        ...x,
        technologies: strings(x.technologies),
        bullets: strings(x.bullets),
        link: link(x.link, source),
      })),
    (x) => x.name!,
  );
  data.certifications = unique(
    data.certifications.filter((x) => x.name).map((x) => ({ ...x, date: date(x.date) })),
  );
  return data;
}
