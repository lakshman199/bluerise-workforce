import {
  type ParsedResume,
  US_COUNTRY,
  US_STATES,
  countries,
  isCountryCode,
} from '@bluerise/shared-types';
import { parsePhoneNumberFromString } from 'libphonenumber-js/max';
import { DEFAULT_PHONE_COUNTRY } from '../../../core/phone/phone-countries';
import { formatPhone } from '../../../core/phone/phone-format';
import { parseResumeContacts } from './resume-prefill';
import {
  type ResumeSkill,
  SKILL_LEVELS,
  WORK_MODES,
  type ResumeEducation,
  type ResumeJob,
  type Resume,
  type ResumeTextField,
} from './resume-builder-data';

// Common ways a resume names a country that are not its standard English name.
const COUNTRY_ALIASES: Record<string, string> = {
  usa: 'US',
  us: 'US',
  'united states of america': 'US',
  america: 'US',
  uk: 'GB',
  'great britain': 'GB',
  england: 'GB',
  scotland: 'GB',
  wales: 'GB',
  uae: 'AE',
};

/** "India", "IN" or "U.S.A." becomes a country code; anything unknown becomes ''. */
export function countryCode(text: string): string {
  const value = text.trim().replace(/\./g, '').toLowerCase();
  if (!value) return '';
  const alias = COUNTRY_ALIASES[value];
  if (alias) return alias;
  if (value.length === 2 && isCountryCode(value.toUpperCase()))
    return value.toUpperCase();
  return countries().find((c) => c.name.toLowerCase() === value)?.code ?? '';
}

// Limit only automatic additions. The candidate can add further skills manually.
const MAX_IMPORTED_SKILLS = 24;
const sections = {
  preferences: /^(?:job|work|employment) preferences/i,
  references: /^(?:professional )?references?/i,
  summary:
    /^(?:(?:professional|career|executive|personal) )?(?:summary|profile|objective)|^about me/i,
  work: /^(?:(?:relevant|professional|work|employment|career|industry) )?(?:experience|employment|history|background)/i,
  education:
    /^(?:education(?: and training)?|academic background|educational qualifications)/i,
  skills:
    /^(?:(?:technical|professional|core|key|computer|soft|relevant|additional|hard) )?(?:skills|competencies|technologies|expertise)|^programming languages/i,
  certificates: /^(?:certifications?|certificates?|licenses and certifications)/i,
  awards: /^(?:achievements?(?: (?:&|and) awards)?|awards|honors)/i,
  ignore:
    /^(?:(?:personal|selected|academic|technical|key|professional|relevant|volunteer) )?(?:projects?(?: experience)?|professional development|responsibilities|accomplishments|career highlights|employment details|activities|interests|languages|spoken languages|languages spoken|language proficiency|coursework|publications|training|volunteering|experience highlights|hobbies|additional information|leadership|volunteer experience)/i,
};
type Section = keyof typeof sections | 'header';
function splitSections(text: string) {
  const result: Record<Section, string[]> = {
    header: [],
    preferences: [],
    references: [],
    summary: [],
    work: [],
    education: [],
    skills: [],
    certificates: [],
    awards: [],
    ignore: [],
  };
  let current: Section = 'header';
  for (const raw of text.split(/\r?\n/)) {
    const line: string = (current === 'skills' ? raw.replace(/\t+/g, '|') : raw)
      .trim()
      .replace(/\s+/g, ' ');
    if (!line) continue;
    const label = line.split(':', 1)[0].trim();
    if (current === 'skills' && /^leadership$/i.test(line)) {
      result.skills.push(line);
      continue;
    }
    // A "Languages" row within Technical Skills commonly precedes Tools and Frameworks.
    if (current === 'skills' && /^languages$/i.test(label) && line.includes(':')) {
      if (
        /\b(?:python|java|typescript|javascript|sql|rust|golang|kotlin|scala|ruby|swift|php)\b|c\+\+|c#/i.test(
          line,
        )
      )
        result.skills.push(line);
      continue;
    }
    const key = (Object.keys(sections) as (keyof typeof sections)[]).find(
      (k) => label.match(sections[k])?.[0].length === label.length,
    );
    if (key) {
      current = key;
      const inline = line.slice(label.length + 1).trim();
      if (inline) result[key].push(inline);
    } else result[current].push(line);
  }
  return result;
}
const monthYear =
  /(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.? +\d{4}|(?:0?[1-9]|1[012])\/\d{4}|(?:19|20)\d{2}/;
const period = new RegExp(
  '\\b(?:' +
    monthYear.source +
    ') *(?:[-–—]|to) *(?:' +
    monthYear.source +
    '|present|current)\\b',
  'i',
);
const occupation =
  /\b(?:engineer|developer|scientist|analyst|architect|designer|technician|assistant|coordinator|specialist|manager|consultant|intern|administrator|director|cashier|driver|barista|teacher|nurse|associate|supervisor|accountant|clerk|worker|chef|cook|receptionist|lead|researcher|programmer|officer|representative|team member|crew member|team leader|employee|server|waiter|waitress|hostess|dishwasher|bartender|attendant|aide|helper|cleaner|janitor|operator|trainer|tutor|cofounder|housekeeper|stockist|packer|stocker|picker|technologist|mechanic|guard|laborer|baker|busser)(?: (?:I{1,3}|IV|[1-4]))?$/i;
const bullet = /^(?:[•●▪*-]|\d+\.)\s*/;
const parts = (line: string) =>
  line
    .replace(bullet, '')
    .split(/\s*[|–—]\s*| +(?:at|@|-) +/i)
    .map((x) => x.trim())
    .filter(Boolean);
const location = /^(?:remote|[\p{L} .'-]+, [\p{L} .'-]+)$/iu;
function fit(value: string | null | undefined, max: number) {
  return typeof value === 'string' && value.trim().length <= max ? value.trim() : '';
}

type ImportedJob = Omit<ResumeJob, 'id'>;

function jobHeader(lines: string[], start: number) {
  const fields: string[] = [];
  for (let i = start; i < Math.min(start + 3, lines.length); i++) {
    const line = lines[i];
    if (bullet.test(line)) break;
    const dates = line.match(period)?.[0];
    const items = parts(dates ? line.replace(dates, '').replace(/[(),\s-]+$/, '') : line);
    const comma = items[0]?.indexOf(', ') ?? -1;
    if (comma > 0 && occupation.test(items[0].slice(0, comma))) {
      items.splice(0, 1, items[0].slice(0, comma), items[0].slice(comma + 2));
    }
    fields.push(...items);
    if (fields.length > 3) break;
    // A date anchors the header. An undated job needs a clear title and
    // employer together on one line, or an immediately following bullet.
    if (
      !dates &&
      !(fields.length >= 2 && (i === start || bullet.test(lines[i + 1] ?? '')))
    )
      continue;
    const [first, second, third] = fields;
    if (!first || !second || (third && !location.test(third))) break;
    const reversed = occupation.test(second);
    const titleFirst = occupation.test(first);
    if (reversed && titleFirst) break;
    // A dedicated title row followed by "employer — city, state" and a
    // date range is strong evidence even for an unfamiliar occupation.
    if (
      !reversed &&
      !titleFirst &&
      !(
        dates &&
        third &&
        (lines[start].includes('|') || parts(lines[start + 1] ?? '').length === 2) &&
        /^[\p{L} &/'-]{2,80}$/u.test(first)
      )
    )
      break;
    const [title, company] = reversed ? [second, first] : [first, second];
    if (
      title.length > 80 ||
      company.length > 80 ||
      location.test(company) ||
      /[!?]$/.test(company) ||
      /^(?:built|created|developed|managed|supported|maintained|worked|led|designed|implemented|assisted|prepared|greeted|followed)\b/i.test(
        company,
      )
    )
      break;
    // A title | employer line may have a split location and date just below.
    if (!dates && period.test(lines[i + 1] ?? '')) continue;
    let place = third ?? '';
    if (!place && location.test(lines[i + 1] ?? '')) place = lines[++i];
    return { title, company, place: fit(place, 80), dates: fit(dates, 40), last: i };
  }
  return null;
}

function jobs(lines: string[]): ImportedJob[] {
  const entries: ImportedJob[] = [];
  // Normalize only header separators. Keep original descriptions verbatim.
  const headers = lines.map((line) => line.replace(/[‐‑‒−]/g, '-'));
  let description: string[] = [];
  function finish() {
    const last = entries.at(-1);
    if (last) last.desc = fit(description.join('\n'), 800);
    description = [];
  }
  for (let i = 0; i < lines.length; i++) {
    const header = jobHeader(headers, i);
    if (header) {
      finish();
      const { last, ...job } = header;
      entries.push({ ...job, desc: '' });
      i = last;
    } else if (entries.length) {
      description.push(lines[i]);
    }
  }
  finish();
  return entries;
}

function jobText(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ')
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[‐‑‒–—−]/g, '-');
}

function jobKey(job: ImportedJob) {
  return key(jobText(job.title), jobText(job.company));
}

// A partial provider response must not hide another clearly identified job.
function combineJobs(blocks: ReturnType<typeof splitSections>, remote: ImportedJob[]) {
  const local = jobs(blocks.work);
  const source = jobText(blocks.work.join('\n'));
  const excluded = jobText(
    [
      ...blocks.preferences,
      ...blocks.references,
      ...blocks.education,
      ...blocks.ignore,
      ...blocks.certificates,
      ...blocks.skills,
    ].join('\n'),
  );
  // An institution can also be an employer, but only accept it as such
  // when there is evidence outside the education/project sections.
  const supported = remote.filter(
    (job) =>
      !local.some(
        (row) =>
          jobText(row.title) === jobText(job.company) &&
          jobText(row.company) === jobText(job.title),
      ) &&
      (source.includes(jobText(job.company)) || !excluded.includes(jobText(job.company))),
  );
  const merged = new Map<string, ImportedJob>();
  for (const job of [...supported, ...local]) {
    const id = jobKey(job);
    const prior = merged.get(id);
    if (!prior) merged.set(id, job);
    else {
      prior.place ||= job.place;
      prior.dates ||= job.dates;
      prior.desc ||= job.desc;
    }
  }
  function position(job: ImportedJob) {
    const at = source.indexOf(jobText(job.company));
    return at < 0 ? Infinity : at;
  }
  return [...merged.values()].sort((a, b) => position(a) - position(b));
}

const school = /\b(university|college|school|institute|polytechnic|academy)\b/i;
const degree =
  /^(?:master|bachelor|associate|doctor|diploma|high school diploma|[bm]\.?(?:sc|s|a|tech|eng)\.?|mba|ph\.?d\.?)(?:'s|s)?(?:\b| )/i;
function education(lines: string[]) {
  const entries: Omit<ResumeEducation, 'id'>[] = [];
  let item = { school: '', degree: '', year: '', place: '' };
  function finish() {
    if (item.school && item.degree) entries.push(item);
    item = { school: '', degree: '', year: '', place: '' };
  }
  for (const line of lines) {
    const years = line.match(/\b(?:19|20)\d{2}\b/g);
    const fields = parts(
      line
        .replace(period, '')
        .replace(/\b(?:19|20)\d{2}\b/g, '')
        .replace(/[(),\s-]+$/, ''),
    );
    for (const field of fields) {
      if (degree.test(field)) {
        if (item.degree) finish();
        item.degree = fit(field, 100);
      } else if (school.test(field)) {
        if (item.school) finish();
        item.school = fit(field, 100);
      } else if (location.test(field)) item.place = fit(field, 80);
    }
    if (
      years &&
      (item.school || item.degree) &&
      !/present|current|expected|enrolled|since|start/i.test(line)
    )
      item.year = years.at(-1)!;
  }
  finish();
  return entries;
}

function links(header: string) {
  const found: Record<string, Set<string>> = {
    linkedin: new Set(),
    github: new Set(),
    portfolio: new Set(),
  };
  for (const match of header.matchAll(
    /(?:https?:\/\/|www\.|(?:linkedin|github)\.com\/)[^\s|,]+/gi,
  )) {
    const url = match[0].replace(/[.)]+$/, '');
    if (/^(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[\w%-]+\/?$/i.test(url))
      found['linkedin'].add(url);
    else if (/^(?:https?:\/\/)?(?:www\.)?github\.com\/[\w-]+\/?$/i.test(url))
      found['github'].add(url);
    else if (
      /(?:portfolio|website|personal site)\s*:?\s*$/i.test(header.slice(0, match.index))
    )
      found['portfolio'].add(url);
  }
  return Object.fromEntries(
    Object.entries(found).map(([key, urls]) => [
      key,
      urls.size === 1 ? fit([...urls][0], 120) : '',
    ]),
  );
}

// Compare known end months without changing the order of the work section.
function roleDate(value: string) {
  if (/^(present|current)$/i.test(value)) return Infinity;
  const iso = /^(\d{4})(?:-(\d{2})(?:-\d{2})?)?$/.exec(value);
  if (iso) return Number(iso[1]) * 12 + Number(iso[2] ?? 0);
  const end = /^([a-z]+\.?|\d{1,2})[ /]+(\d{4})$/i.exec(value);
  if (!end) return 0;
  const month =
    Number(end[1]) ||
    'jan feb mar apr may jun jul aug sep oct nov dec'
      .split(' ')
      .indexOf(end[1].slice(0, 3).toLowerCase()) + 1;
  return month ? Number(end[2]) * 12 + month : 0;
}

// Count only month-precise employment ranges, once per month across concurrent jobs.
function experienceYears(work: ImportedJob[]): string {
  const today = new Date();
  const now = today.getFullYear() * 12 + today.getMonth() + 1;
  const months = new Set<number>();
  for (const job of work) {
    const dates = job.dates.split(/\s+[–—-]\s+|\s+to\s+|[–—]|(?<=\d)-(?=[a-z])/i);
    if (dates.length !== 2 || dates.some((date) => /^\d{4}$/.test(date))) continue;
    const start = roleDate(dates[0]);
    const end = Math.min(now, roleDate(dates[1]));
    if (start < now - 720 || start >= end) continue;
    for (let month = start; month < end; month++) months.add(month);
  }
  return months.size >= 6 ? String(Math.floor(months.size / 6) / 2) : '';
}

function latestTitle(history: ImportedJob[]) {
  let title = '',
    latest = 0;
  for (const job of history) {
    const end = job.dates
      .split(/\s+[–—-]\s+|\s+to\s+|(?<=\d)[–—-](?=[a-z])/i)
      .at(-1)!
      .replace(/^Until /, '');
    const rank = roleDate(end);
    if (rank > latest) {
      title = job.title;
      latest = rank;
    }
  }
  return title;
}

export function parseBuilderResume(text: string, parsed: Partial<ParsedResume> = {}) {
  const blocks = splitSections(text);
  const header = blocks.header.join('\n');
  const contact = parseResumeContacts(header);
  const region = fit(parsed.stateProvince, 80) || fit(contact.stateProvince, 80);
  const state = US_STATES.find((s) =>
    [s.name, s.code].some((x) => x.toLowerCase() === region.toLowerCase()),
  );
  // A stated country wins; otherwise a US state means the US. Never guessed from the phone.
  const country = countryCode(fit(parsed.country, 80)) || (state ? US_COUNTRY : '');
  const number = parsed.phone || contact.phone;
  const phone = number ? parsePhoneNumberFromString(number, 'US') : undefined;
  const titles = blocks.header.filter((x) => occupation.test(x) && !/[|@]/.test(x));
  const headline = blocks.header
    .find((line) => /^(?:professional title|current role|headline):\s*\S/i.test(line))
    ?.split(':')
    .slice(1)
    .join(':')
    .trim();
  // Preferences are declarations, never inferred from duties or previous pay.
  const preference = (label: RegExp) => {
    const values = blocks.preferences
      .filter((line) => label.test(line))
      .map((line) => line.slice(line.indexOf(':') + 1).trim());
    return values.length === 1 ? values[0] : '';
  };
  const modes = preference(/^work modes?:/i)
    .split(/[,;|·]/)
    .map((x) => x.trim().replace(/-/g, ' ').toLowerCase());
  const salary = preference(/^(?:target salary|salary range|desired salary):/i)
    .replace(/[$,]/g, '')
    .match(/^(\d{1,7})\s*[-–—]\s*(\d{1,7})\s*(?:\/|per )\s*(hour|year)$/i);
  const references = blocks.references.flatMap((line) => {
    const values = line.replace(bullet, '').split(/\s*[|·]\s*/);
    const contact = values.pop() ?? '';
    const [name, role = '', company = ''] = values;
    if (
      !name ||
      values.length > 3 ||
      values.some((x) => x.length > 80) ||
      contact.length > 120 ||
      !(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact) || /^\+?[\d ()-]{7,25}$/.test(contact))
    )
      return [];
    return [{ name, role, company, contact }];
  });
  const fields: Partial<Record<ResumeTextField, string>> = {
    category: fit(preference(/^(?:job )?category:/i), 80),
    positionType: fit(
      preference(/^(?:target role|desired position(?: type)?|position type):/i),
      80,
    ),
    first: fit(parsed.firstName, 80) || fit(contact.firstName, 80),
    last: fit(parsed.lastName, 80) || fit(contact.lastName, 80),
    email: fit(parsed.email, 254) || fit(contact.email, 254),
    city: fit(parsed.city, 80) || fit(contact.city, 80),
    country,
    state: country === US_COUNTRY ? (state?.code ?? '') : '',
    title: fit(headline, 80) || (titles.length === 1 ? fit(titles[0], 80) : ''),
    summary:
      fit(parsed.professionalSummary, 1200) || fit(blocks.summary.join('\n'), 1200),
    ...links(header),
  };
  if (fit(parsed.github, 120)) fields.github = parsed.github!;
  if (fit(parsed.linkedin, 120)) fields.linkedin = parsed.linkedin!;
  if (parsed.websites?.length === 1 && fit(parsed.websites[0], 120))
    fields.portfolio = parsed.websites[0];
  if (phone?.country && phone.isPossible()) {
    fields.phoneCountry = phone.country;
    fields.phone = formatPhone(phone.nationalNumber);
  }
  // A printed skills list owns spelling and order, even when Gemini returns a subset.
  const listed = blocks.skills.flatMap((line) => {
    const row = line.replace(bullet, '');
    if (
      /^(?:built|led|maintained|implemented|developed|managed|worked|used|assisted|created|designed|supported|deployed)\s/i.test(
        row,
      ) ||
      /[.!?]$/.test(row)
    )
      return [];
    const [label, ...values] = row.split(':');
    if (values.length && /spoken|human|language proficiency/i.test(label)) return [];
    return (values.length ? values.join(':') : label).split(
      /[,;|•●▪]|\s+·\s+(?!(?:beginner|intermediate|advanced|expert)\b)/i,
    );
  });
  // Gemini can recover alternative labels, but a mention in job prose is not a skill declaration.
  const evidence = [...blocks.header, ...blocks.summary].flatMap((line) => {
    const match = line.match(
      /^(?:tools|tech stack|technology stack|proficiencies|expertise in|proficient in|skilled in)\s*:?\s+(.+)$/i,
    );
    return match ? match[1].split(/[,;|•●▪]/).map((v) => v.trim()) : [];
  });
  const names = listed.length
    ? listed
    : (parsed.technicalSkills ?? []).flatMap((value) => {
        const match = evidence.find((item) => key(item) === key(value));
        return match ? [match] : [];
      });
  const skills = new Map<string, ResumeSkill>();
  const spoken = new Set((parsed.spokenLanguages ?? []).map((x) => key(x)));
  for (const raw of names) {
    const item = raw.trim().replace(bullet, '');
    const rating = item.match(
      /\s+(?:\(|[-–—·]\s*)(beginner|intermediate|advanced|expert)\)?$/i,
    );
    const name = item.slice(0, rating?.index).trim();
    if (
      !name ||
      name.length > 60 ||
      spoken.has(key(name)) ||
      /^(english|spanish|french|hindi|telugu|german|mandarin)$/i.test(name)
    )
      continue;
    const level =
      SKILL_LEVELS.find((l) => l.toLowerCase() === rating?.[1].toLowerCase()) ?? '';
    if (!skills.has(key(name))) skills.set(key(name), { name, level });
    if (skills.size === MAX_IMPORTED_SKILLS) break;
  }
  // Certificates use the existing editable achievement title, year and description.
  const certificates = blocks.certificates.flatMap((line) => {
    const [name, issuer, year, ...extra] = parts(line);
    if (!name || name.length > 100 || extra.length || (year && !/^\d{4}$/.test(year)))
      return [];
    const dated = issuer && /^\d{4}$/.test(issuer);
    return [
      {
        desc: dated ? '' : fit(issuer, 200),
        title: name,
        year: dated ? issuer : (year ?? ''),
      },
    ];
  });
  const achievements = blocks.awards.flatMap((line) => {
    const [title, year, ...rest] = parts(line);
    return title && title.length <= 100 && !rest.length && (!year || /^\d{4}$/.test(year))
      ? [{ title, year: year ?? '', desc: '' }]
      : [];
  });
  const history = (parsed.workExperience ?? []).flatMap((job) => {
    const title = fit(job.jobTitle, 80),
      company = fit(job.employer, 80);
    if (!title || !company) return [];
    const end = job.current ? 'Present' : job.endDate;
    const dates =
      job.startDate && end
        ? job.startDate + ' – ' + end
        : job.startDate
          ? 'From ' + job.startDate
          : end === 'Present'
            ? 'Present'
            : end
              ? 'Until ' + end
              : '';
    return [
      {
        title,
        company,
        dates: fit(dates, 40),
        place: fit(job.location, 80),
        desc: fit(job.bullets?.join('\n'), 800),
      },
    ];
  });
  const schools = (parsed.education ?? []).flatMap((entry) => {
    const school = fit(entry.institution, 100);
    const field = fit(entry.fieldOfStudy, 100);
    const degree = fit(entry.degree, 100);
    if (!school || (!degree && !field)) return [];
    const program =
      degree && field && !degree.toLowerCase().includes(field.toLowerCase())
        ? degree + ' in ' + field
        : degree || field;
    return [
      {
        school,
        degree: fit(program, 100) || degree,
        place: fit(entry.location, 80),
        year: entry.endDate?.slice(0, 4) ?? '',
      },
    ];
  });
  const credentials = (parsed.certifications ?? []).flatMap((cert) => {
    const degree = fit(cert.name, 100);
    return degree
      ? [{ title: degree, desc: fit(cert.issuer, 200), year: fit(cert.date, 20) }]
      : [];
  });
  // Keep local evidence when a section is absent. Projects and spoken languages
  // have no matching builder controls and must not be repurposed as skills.
  const work = combineJobs(blocks, history);
  fields.title = latestTitle(work) || fields.title;
  fields.years = experienceYears(work);
  return {
    fields,
    references,
    modes: WORK_MODES.filter((mode) => modes.includes(mode.toLowerCase())),
    salary:
      salary && Number(salary[1]) <= Number(salary[2])
        ? {
            salaryMin: salary[1],
            salaryMax: salary[2],
            salaryUnit: salary[3].toLowerCase(),
          }
        : null,
    skills: [...skills.values()],
    jobs: work,
    education: schools.length ? schools : education(blocks.education),
    achievements: [...achievements, ...(credentials.length ? credentials : certificates)],
  };
}

const key = (...parts: string[]) =>
  parts.map((x) => x.toLowerCase().replace(/\s+/g, ' ').trim()).join('|');

// Only structured identities are retained, so editing or deleting an imported row
// cannot bring back its original version on a second upload.
export class ResumeImport {
  readonly edited = new Set<ResumeTextField>();
  modesEdited = false;
  readonly editedRows = new Set<string>();
  // Manual edits create new objects, so only untouched imports are replaceable.
  readonly importedSkills = new WeakSet<ResumeSkill>();
  private readonly removedSkills = new Set<string>();
  removeSkill(name: string) {
    this.removedSkills.add(key(name));
  }
  private readonly seen = new Set<string>();

  merge(
    current: Resume,
    source: ReturnType<typeof parseBuilderResume>,
    nextId: () => number,
  ) {
    const result = structuredClone(current);
    for (const field of Object.keys(source.fields) as ResumeTextField[]) {
      const value = source.fields[field];
      if (!value || this.edited.has(field)) continue;
      if (field === 'phoneCountry' || field === 'phone') {
        if (
          current.phone ||
          this.edited.has('phone') ||
          ((this.edited.has('phoneCountry') ||
            current.phoneCountry !== DEFAULT_PHONE_COUNTRY) &&
            current.phoneCountry !== source.fields.phoneCountry)
        )
          continue;
      } else if (current[field]) continue;
      Object.assign(result, { [field]: value });
    }
    // The State box is only for the US (an imported state can meet a chosen country).
    if (result.country !== US_COUNTRY) result.state = '';
    if (!current.modes.length && !this.modesEdited) result.modes = source.modes;
    if (
      source.salary &&
      !current.salaryMin &&
      !current.salaryMax &&
      !this.edited.has('salaryUnit') &&
      !this.edited.has('salaryMin') &&
      !this.edited.has('salaryMax')
    )
      Object.assign(result, source.salary);
    const editedRows = this.editedRows;
    function add<T extends { id: number }>(
      section: string,
      rows: T[],
      items: Omit<T, 'id'>[],
      identity: (row: Omit<T, 'id'>) => string,
      seen: Set<string>,
    ) {
      for (const item of items) {
        const signature = identity(item);
        if (seen.has(signature)) continue;
        seen.add(signature);
        if (rows.some((row) => identity(row) === signature)) continue;
        const empty = rows.find(
          (row) =>
            !editedRows.has(section + row.id) &&
            Object.entries(row).every(([k, v]) => k === 'id' || !v),
        );
        if (empty) Object.assign(empty, item);
        else rows.push({ ...item, id: nextId() } as T);
      }
    }
    add(
      'references',
      result.references,
      source.references,
      (x) => key('ref', x.name, x.contact),
      this.seen,
    );
    add('jobs', result.jobs, source.jobs, (x) => 'job|' + jobKey(x), this.seen);
    add(
      'education',
      result.education,
      source.education,
      (x) => key('edu', x.school, x.degree),
      this.seen,
    );
    add(
      'achievements',
      result.achievements,
      source.achievements,
      (x) => key('award', x.title),
      this.seen,
    );
    result.skills = current.skills.filter((skill) => !this.importedSkills.has(skill));
    for (const skill of source.skills) {
      if (
        this.removedSkills.has(key(skill.name)) ||
        result.skills.some((s) => key(s.name) === key(skill.name))
      )
        continue;
      result.skills.push(skill);
      this.importedSkills.add(skill);
    }
    return result;
  }
}
