import { getCountries, getCountryCallingCode } from 'libphonenumber-js/min';
import { describe, expect, it } from 'vitest';

import { PHONE_COUNTRIES, dialCode } from './phone-countries';

describe('Job seeker phone country choices', () => {
  it('matches the installed numbering data (refresh with node apps/web/phone-config.mjs)', () => {
    expect(PHONE_COUNTRIES.map((country) => country.code).sort()).toEqual(
      getCountries().sort(),
    );
    for (const code of getCountries()) {
      expect(dialCode(code)).toBe('+' + getCountryCallingCode(code));
    }
  });
});
