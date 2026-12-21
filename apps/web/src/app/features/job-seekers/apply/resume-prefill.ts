import {
  JOB_SEEKER_PREFIXES,
  type JobSeekerPrefix,
  US_STATES,
} from '@bluerise/shared-types';

import { findPhoneNumbersInText } from 'libphonenumber-js/max';

export interface TalentPoolResumePrefill {
  firstName?: string;
  lastName?: string;
  phone?: string;
  email?: string;
  titlePrefix?: JobSeekerPrefix;
  middleName?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  stateProvince?: string;
  postalCode?: string;
  country?: string;
}

const section =
  /^(?:(?:professional|technical|work|employment|career|relevant|job|prior) )?(?:experience|history|summary|profile|skills|education|objective|references?|employer|employment|manager|supervisor|company|projects|certifications|about me|qualifications)\b/i;
const heading =
  /^(?:resume|curriculum vitae|contact(?: information| details)?|personal (?:information|details)):?$/i;
const nonName =
  /\b(?:resume|curriculum|vitae|technical|software|scientist|representative|machine|technology|logistics|university|college|bank|staffing|contact|information|personal|details|professional|work|experience|summary|objective|skills|education|references?|employment|company|corporation|corp|inc|llc|ltd|co|group|solutions|services|industries|technologies|systems|partners|associates|enterprises|restaurant|cafe|hotel|store|market|construction|cleaning|warehouse|retail|sales|customer|service|support|manager|supervisor|director|lead|specialist|driver|cook|chef|cashier|server|assistant|associate|technician|engineer|developer|designer|analyst|consultant|coordinator|worker|senior|junior|general|labor|office|administrative|team|member|delivery|full|part|time|seeking|available|united|states|city|street|road|avenue|address|phone|email|name|and)\b/i;
const particle = /^(?:de|del|la|las|los|da|dos|di|du|van|von|der|den|le|al|bin)$/i;

// PDF extraction can put a title on the same line as the name. Only
// separate recognized titles, never an arbitrary second person or employer.
const titleSuffix =
  /(?:\s+[-–—:]\s+|,\s*|\s+)(?:senior |junior |lead )?(?:ai\/ml|machine learning|software|data|systems|web|project|product|operations|sales|customer service|delivery|warehouse|administrative) (?:engineer|developer|analyst|scientist|manager|representative|driver|associate|assistant)$/i;

function headerName(line: string): TalentPoolResumePrefill | undefined {
  if (endsWithLocation(line) || countryLine.test(line)) return;
  const words = line
    .replace(titleSuffix, '')
    .replace(/^(?:full )?name:\s*/i, '')
    .split(' ');
  const prefix = JOB_SEEKER_PREFIXES.find(
    (p) => p.toLowerCase() === words[0].toLowerCase(),
  );
  if (prefix) words.shift();
  if (words.length < 2 || words.length > 6 || nonName.test(words.join(' '))) return;
  const valid = (word: string) => /^\p{Lu}[\p{L}\p{M}]+(?:[-'’]\p{L}+)*$/u.test(word);
  const firstName = words[0];
  if (!valid(firstName) || !valid(words[words.length - 1])) return;
  let start = words.length - 1;
  while (start > 1 && particle.test(words[start - 1])) start--;
  const middle = words.slice(1, start);
  if (
    middle.length > 2 ||
    middle.some((word) => !valid(word) && !/^\p{Lu}\.?$/u.test(word))
  )
    return;
  return {
    firstName,
    lastName: words.slice(start).join(' '),
    ...(prefix ? { titlePrefix: prefix } : {}),
    ...(middle.length ? { middleName: middle.join(' ') } : {}),
  };
}

const stateCodes = new Set<string>([
  ...US_STATES.map((state) => state.code),
  'PR',
  'GU',
  'VI',
  'AS',
  'MP',
]);
const stateNames = new Set(US_STATES.map((state) => state.name.toLowerCase()));

function endsWithLocation(value: string): boolean {
  const line = value.trim();
  const comma = line.lastIndexOf(',');
  if (comma >= 0) {
    const city = line.slice(0, comma).split(',').pop()?.trim() ?? '';
    const state = line.slice(comma + 1).trim();
    return (
      /^\p{L}[\p{L} .’'-]*$/u.test(city) &&
      (stateCodes.has(state) || stateNames.has(state.toLowerCase()))
    );
  }
  // Keep unpunctuated city/state codes, except ID which can label an identifier.
  const code = line.match(/\p{L} ([A-Z]{2})$/u)?.[1];
  return !!code && code !== 'ID' && stateCodes.has(code);
}

function collectZips(line: string, previous: string, zips: Set<string>): void {
  for (const match of line.matchAll(/\b(\d{5})(?:-\d{4})?(?![\w-])/g)) {
    const zip = match[1];
    if (zip < '00501' || zip > '99950') continue;
    const before = line.slice(0, match.index);
    const wrapped = line === match[0] && endsWithLocation(previous);
    if (wrapped || /\bzip(?: code)?\s*:?\s*$/i.test(before) || endsWithLocation(before)) {
      zips.add(zip);
    }
  }
}

const street =
  /^\d+[a-z]?\s+[\p{L}\d .'-]+ (?:st(?:reet)?|rd|road|ave(?:nue)?|blvd|boulevard|dr(?:ive)?|ln|lane|way|ct|court|pl(?:ace)?|pkwy|parkway|highway|hwy)\.?$/iu;
const countryLine =
  /^(?:United States(?: of America)?|U\.?S\.?A?\.?|India|Canada|United Kingdom|Australia)$/i;

// Stop address collection at organization lines even without a section heading.
const organization = /\b(?:university|college|institute|corporation|inc|llc|ltd|corp)\b/i;

function headerAddress(header: string[]): TalentPoolResumePrefill {
  const addressLines: string[] = [];
  for (const raw of header) {
    // PDF text can place the next contact column on the same line.
    const line = raw
      .replace(/\s+(?=(?:phone|email|mobile):|\+1[ .-]?\(?\d{3}[) .-]|\S+@).*$/i, '')
      .replace(/^(?:address|location):\s*/i, '');
    if (
      !line.includes('@') &&
      organization.test(line) &&
      !street.test(line.split(',')[0]) &&
      !/^(?:University|College) \p{L}+,/iu.test(line)
    )
      break;
    const previous = addressLines.at(-1);
    if (
      previous?.endsWith(',') &&
      (stateCodes.has(line) || stateNames.has(line.toLowerCase()))
    ) {
      addressLines[addressLines.length - 1] = previous + ' ' + line;
    } else {
      addressLines.push(line);
    }
  }
  const zips = new Set<string>();
  addressLines.forEach((line, i) => collectZips(line, addressLines[i - 1] ?? '', zips));
  if (zips.size > 1) return {};
  const locations: TalentPoolResumePrefill[] = [];
  const countries = new Set(addressLines.filter((line) => countryLine.test(line)));
  const streets = new Set<string>();
  const units = new Set<string>();
  for (const line of addressLines) {
    const parts = line.split(/\s*,\s*/);
    if (street.test(parts[0])) streets.add(parts.shift()!);
    if (
      /^(?:apt\.?|suite|unit|apartment|building)\s+#?[a-z0-9-]{1,12}$/i.test(
        parts[0] ?? '',
      )
    )
      units.add(parts.shift()!);
    if (parts.length && countryLine.test(parts[parts.length - 1]))
      countries.add(parts.pop()!);
    const indian = parts.join(', ').match(/^([\p{L} .'-]+), ([\p{L} .'-]+) [1-9]\d{5}$/u);
    if (indian && countries.has('India')) {
      locations.push({
        city: indian[1],
        stateProvince: indian[2],
        postalCode: indian[0].slice(-6),
      });
      continue;
    }
    const location = parts.join(', ').replace(/\s+\d{5}(?:-\d{4})?$/, '');
    if (!endsWithLocation(location)) continue;
    const separator = location.includes(',')
      ? location.lastIndexOf(',')
      : location.lastIndexOf(' ');
    const city = location.slice(0, separator).trim();
    if (!/^\p{L}[\p{L} .’'-]*$/u.test(city)) continue;
    locations.push({ city, stateProvince: location.slice(separator + 1).trim() });
  }
  if (locations.length > 1 || streets.size > 1 || countries.size > 1) return {};
  const result = locations[0] ?? {};
  const address = unique(streets);
  const country = unique(countries);
  if (address) {
    result.addressLine1 = address;
    const unit = unique(units);
    if (unit) result.addressLine2 = unit;
  }
  if (country) result.country = country;
  const zip = unique(zips);
  if (zip) result.postalCode = zip;
  return result;
}

const phonePattern =
  /(?<![\w+.-])(?:\+?1[ .-]?)?(?:\([2-9]\d{2}\)|[2-9]\d{2})[ .-]?[2-9]\d{2}[ .-]?\d{4}(?!\w)/g;

function unique(values: Set<string>): string | undefined {
  return values.size === 1 ? [...values][0] : undefined;
}

export function parseResumeContacts(text: string): TalentPoolResumePrefill {
  // Limit matches to the opening block, before work history or references.
  const lines = text
    .slice(0, 2000)
    .split(/\r?\n|[|•]/)
    .map((line) => line.trim().replace(/\s+/g, ' '))
    .filter((line) => line && !heading.test(line))
    .slice(0, 10);
  const boundary = lines.findIndex((line) => section.test(line));
  const header = boundary < 0 ? lines : lines.slice(0, boundary);
  const emails = new Set<string>();
  const phones = new Set<string>();
  for (const line of header) {
    for (const token of line.replace(/^e-?mail:\s*/i, '').split(/[\s,;<>]+/)) {
      if (
        token.length <= 254 &&
        !token.includes('..') &&
        /^[a-z0-9_+-][a-z0-9._+-]{0,63}(?<!\.)@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}$/i.test(
          token,
        )
      ) {
        emails.add(token.toLowerCase());
      }
    }

    if (!/\b(?:id|account|order|fax|employee|license)\b/i.test(line)) {
      // Never strip a foreign calling code and read the remaining digits as a US phone.
      if (/\+[2-9]\d/.test(line)) {
        for (const { number } of findPhoneNumbersInText(line, 'US')) {
          if (number.isValid())
            phones.add(
              number.countryCallingCode === '1' ? number.nationalNumber : number.number,
            );
        }
        continue;
      }
      for (const match of line.matchAll(phonePattern)) {
        const digits = match[0].replace(/\D/g, '').slice(-10);
        if (!/^(?:\d11|\d{3}\d11)|^(\d)\1{9}$/.test(digits)) phones.add(digits);
      }
    }
  }

  const result = headerAddress(header);
  const email = unique(emails);
  const phone = unique(phones);
  const zip = result.postalCode;
  if (email) result.email = email;
  if (phone) result.phone = phone;

  // A contact row may precede the name in the extracted reading order.
  const first = header.findIndex((line) => {
    if (email && line.toLowerCase().includes(email)) return false;
    if (phone && line.replace(/\D/g, '').endsWith(phone.replace(/^\+/, ''))) return false;
    return true;
  });
  const name = headerName(header[first] ?? '');
  if (
    name &&
    (email ||
      phone ||
      zip ||
      result.city ||
      header.length === 1 ||
      /^(?:full )?name:/i.test(header[first])) &&
    !header.slice(first + 1).some((line) => headerName(line))
  ) {
    Object.assign(result, name);
  }
  return result;
}
