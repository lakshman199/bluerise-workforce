import type { JobSeekerRole } from '@bluerise/shared-types';

// Complete occupational titles only. Isolated skills are not job titles.
const titles: [RegExp, JobSeekerRole][] = [
  [/^(line cook|chef|sous chef)$/i, 'linecook'],
  [/^prep cook$/i, 'prep'],
  [/^dishwasher$/i, 'dish'],
  [/^(restaurant server|waiter|waitress|food server)$/i, 'server'],
  [/^(cashier|restaurant host|hostess)$/i, 'cashier'],
  [/^barista$/i, 'barista'],
  [/^delivery driver$/i, 'driver'],
  [/^(retail (sales )?associate|stock clerk|retail assistant)$/i, 'retail'],
  [/^(cleaner|janitor|housekeeper|custodian)$/i, 'cleaner'],
  [/^(house |commercial )?painter$/i, 'painter'],
  [/^construction (helper|worker|laborer)$/i, 'construction'],
  [/^(landscaper|landscape technician|snow removal worker)$/i, 'landscape'],
  [/^warehouse (associate|worker|operative|technician|picker)$/i, 'warehouse'],
  [/^car wash attendant$/i, 'carwash'],
  [/^(nail technician|beautician)$/i, 'beauty'],
  [/^(healthcare aide|home health aide|nursing assistant)$/i, 'aide'],
  [
    /^(administrative assistant|office assistant|office administrator|receptionist)$/i,
    'office',
  ],
];

const spoken =
  'English Spanish Hindi Telugu French Portuguese German Arabic Mandarin Cantonese Chinese Japanese Korean Vietnamese Tagalog Filipino Russian Italian Urdu Punjabi Bengali Tamil Gujarati Marathi Kannada Malayalam Nepali Polish Dutch Ukrainian Turkish Swahili Persian Thai Indonesian Malay Hebrew Romanian Greek Somali'
    .split(' ')
    .concat('Haitian Creole');

function readLanguages(line: string) {
  const values: string[] = [];
  for (const item of line.split(/[,;|•/]| +and +/i)) {
    const name = item
      .trim()
      .replace(
        /\s*[(–—:-]?\s*\b(native|bilingual|fluent|professional|conversational|intermediate|advanced|basic|[abc][12])\)?$/i,
        '',
      )
      .trim()
      .toLowerCase();
    const match = spoken.find((language) => language.toLowerCase() === name);
    if (!match) return [];
    values.push(match);
  }
  return values;
}

const months = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
const date =
  /(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.? +\d{4}|(?:0?[1-9]|1[012])\/\d{4}|\d{4}-(?:0[1-9]|1[012])/;
const range = new RegExp(
  '(?<![\\w/.-])(' +
    date.source +
    ') *(?:[-–—]|to) *(' +
    date.source +
    '|present|current)(?![\\w/.-])',
  'i',
);

function month(value: string, now: number) {
  if (/^(present|current)$/i.test(value)) return now;
  if (value.includes('-'))
    return Number(value.slice(0, 4)) * 12 + Number(value.slice(5)) - 1;
  const index = value.includes('/')
    ? Number(value.split('/')[0]) - 1
    : months.indexOf(value.slice(0, 3).toLowerCase());
  return Number(value.slice(-4)) * 12 + index;
}

const employment =
  /^(?:(?:professional|relevant|work|employment|career|job|industry) )?(?:experience|employment)$|^(?:work|employment|career|job) history$/i;
const boundary =
  /\b(education|coursework|certificates?|certifications?|projects?|academic|volunteer(?:ing)?|skills|training|references|awards|interests|publications|summary|objective|programming languages|qualifications|activities)\b/i;
const languageHeading =
  /^(languages(?: spoken)?|spoken languages|language proficiency|foreign languages)(?: *: *(.*))?$/i;

export function parseResumeWork(text: string, today = new Date()) {
  const now = today.getFullYear() * 12 + today.getMonth();
  const worked = new Set<number>();
  const roles = new Set<JobSeekerRole>();
  const languages = new Set<string>();
  let section: 'header' | 'jobs' | 'other' | 'languages' = 'header';
  let jobLabel = false;
  let ambiguous = false;
  let invalidLanguages = false;
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.replace(/^[\s•*-]+|[:\s]+$/g, '').replace(/\s+/g, ' '))
    .filter(Boolean);
  for (const [i, line] of lines.entries()) {
    const heading = line.match(languageHeading);
    if (heading) {
      section = 'languages';
      if (!heading[2]) continue;
    } else if (employment.test(line)) {
      section = 'jobs';
      jobLabel = false;
      continue;
    } else if (boundary.test(line)) {
      section = 'other';
      continue;
    }
    if (section === 'languages') {
      const list = readLanguages(heading?.[2] ?? line);
      if (!list.length) {
        invalidLanguages = true;
        section = 'other';
      }
      list.forEach((name) => languages.add(name));
      continue;
    }
    if (section !== 'jobs' && !(section === 'header' && i < 5)) continue;
    const dates = line.match(range);
    const label = line.replace(range, '').replace(/^[\s,|–—()-]+|[\s,|–—()-]+$/g, '');
    for (const part of label.split(/ *[|,–—•] *| +(?:at|@|-) +/i)) {
      const title = part.replace(/^(?:senior|lead|junior|job title:|role:) +/i, '');
      const role = titles.find(([pattern]) => pattern.test(title))?.[1];
      if (role && roles.size < 3) roles.add(role);
    }
    if (section !== 'jobs') continue;
    if (label && label.length < 110 && /[a-z]/i.test(label) && !/\d{4}/.test(label))
      jobLabel = true;
    if (!dates) {
      if (/\b(?:19|20)\d\d *(?:[-–—]|to) *(?:\d{4}|present|current)/i.test(line))
        ambiguous = true;
      continue;
    }
    const start = month(dates[1], now),
      end = month(dates[2], now);
    // Count elapsed months once across concurrent jobs, excluding the incomplete end month.
    if (!jobLabel || start < now - 720 || end > now || start >= end || range.test(label))
      ambiguous = true;
    else for (let m = start; m < end; m++) worked.add(m);
    jobLabel = false;
  }
  const years = Math.floor(worked.size / 6) / 2;
  const names = [...languages].join(', ');
  return {
    roles: [...roles],
    experienceYears: !ambiguous && years ? years : undefined,
    languages: !invalidLanguages && names && names.length <= 100 ? names : undefined,
  };
}
