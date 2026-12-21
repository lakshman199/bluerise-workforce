import { REGION_DIAL_CODES } from './region-dial-codes';

/** One choice in the phone country code dropdown. */
export interface PhoneCountry {
  /** Two-letter country code, e.g. "US". */
  code: string;
  name: string;
  /** Calling code with the plus, e.g. "+1". */
  dial: string;
  flag: string;
}

export const DEFAULT_PHONE_COUNTRY = 'US';

/** Turns "US" into the 🇺🇸 flag (two regional-indicator letters). */
function flagEmoji(code: string): string {
  return String.fromCodePoint(...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

const regionNames = new Intl.DisplayNames(['en'], { type: 'region' });

function toPhoneCountry([code, dial]: readonly [string, string]): PhoneCountry {
  return {
    code,
    name: regionNames.of(code) ?? code,
    dial,
    flag: flagEmoji(code),
  };
}

const sorted = REGION_DIAL_CODES.map(toPhoneCountry).sort((a, b) =>
  a.name.localeCompare(b.name),
);

/**
 * Every country with its calling code from libphonenumber-js. The United States comes first, then A to Z.
 */
export const PHONE_COUNTRIES: readonly PhoneCountry[] = [
  ...sorted.filter((c) => c.code === DEFAULT_PHONE_COUNTRY),
  ...sorted.filter((c) => c.code !== DEFAULT_PHONE_COUNTRY),
];

/** "+1" for "US"; empty for an unknown code. */
export function dialCode(code: string): string {
  return PHONE_COUNTRIES.find((c) => c.code === code)?.dial ?? '';
}
