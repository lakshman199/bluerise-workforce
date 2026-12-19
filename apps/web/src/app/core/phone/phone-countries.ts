import {
  type CountryCode,
  getCountries,
  getCountryCallingCode,
} from 'libphonenumber-js/min';

import { DEFAULT_PHONE_COUNTRY } from './default-phone-country';

/** One choice in the phone country code dropdown. */
export interface PhoneCountry {
  /** Two-letter country code, e.g. "US". */
  code: string;
  name: string;
  /** Calling code with the plus, e.g. "+1". */
  dial: string;
  flag: string;
}

export { DEFAULT_PHONE_COUNTRY };

/** Turns "US" into the 🇺🇸 flag (two regional-indicator letters). */
function flagEmoji(code: string): string {
  return String.fromCodePoint(...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

const regionNames = new Intl.DisplayNames(['en'], { type: 'region' });

function toPhoneCountry(code: CountryCode): PhoneCountry {
  return {
    code,
    name: regionNames.of(code) ?? code,
    dial: `+${getCountryCallingCode(code)}`,
    flag: flagEmoji(code),
  };
}

const sorted = getCountries()
  .map(toPhoneCountry)
  .sort((a, b) => a.name.localeCompare(b.name));

/**
 * Every country with its calling code, from libphonenumber-js (kept up to date by that
 * library, not typed by hand). The United States comes first, then A to Z.
 */
export const PHONE_COUNTRIES: readonly PhoneCountry[] = [
  ...sorted.filter((c) => c.code === DEFAULT_PHONE_COUNTRY),
  ...sorted.filter((c) => c.code !== DEFAULT_PHONE_COUNTRY),
];

/** "+1" for "US"; empty for an unknown code. */
export function dialCode(code: string): string {
  return PHONE_COUNTRIES.find((c) => c.code === code)?.dial ?? '';
}
