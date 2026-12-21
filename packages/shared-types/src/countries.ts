import { resumeStateCode } from './us-states';

export interface Country {
  /** ISO 3166-1 alpha-2 code, such as "US" or "IN". This is what gets saved. */
  code: string;
  /** English name, such as "United States". This is what people see. */
  name: string;
}

/**
 * Every ISO 3166-1 alpha-2 country code. Only the codes are kept here: the English names
 * come from the browser's (or Node's) built-in list, so the website does not download
 * 250 names on every page.
 */
export const COUNTRY_CODES: readonly string[] = [
  'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ',
  'BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR',
  'CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR',
  'GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU',
  'ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ',
  'LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ',
  'MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF',
  'PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI',
  'SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR',
  'TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW',
]
  .join(' ')
  .split(' ');

/** The country whose resumes also have a state. */
export const US_COUNTRY = 'US';

/** Filter for resumes that have no country (saved before Country was asked). */
export const NO_COUNTRY = 'NONE';

let names: Intl.DisplayNames | undefined;
let sorted: readonly Country[] | undefined;

/** "IN" → "India"; anything that is not a country code → ''. */
export function countryName(code: string): string {
  if (!isCountryCode(code)) return '';
  names ??= new Intl.DisplayNames(['en'], { type: 'region', fallback: 'code' });
  return names.of(code) ?? code;
}

/** Every country with its English name, sorted by name, for dropdowns and lists. */
export function countries(): readonly Country[] {
  sorted ??= COUNTRY_CODES.map((code) => ({ code, name: countryName(code) })).sort(
    (a, b) => a.name.localeCompare(b.name, 'en'),
  );
  return sorted;
}

export function isCountryCode(value: string): boolean {
  return COUNTRY_CODES.includes(value);
}

/**
 * The country a saved resume belongs to: its Country answer, or "US" for resumes saved
 * before Country was asked that have a US state. null when there is none.
 */
export function resumeCountryCode(data: Record<string, unknown>): string | null {
  const country = data['country'];
  if (typeof country === 'string' && isCountryCode(country)) return country;
  return resumeStateCode(data) ? US_COUNTRY : null;
}
