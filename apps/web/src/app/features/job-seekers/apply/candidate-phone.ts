import { isSupportedCountry, parsePhoneNumberFromString } from 'libphonenumber-js/max';
import { dialCode } from '../../../core/phone/phone-countries';

export function candidatePhone(input: string, region: string): string | undefined {
  const value = input.trim();
  if (!isSupportedCountry(region) || !/^\+?[\d(). -]+$/.test(value)) return;
  const dial = dialCode(region);
  const digits = value.replace(/\D/g, '');
  if (dial === '+1' && digits.length !== (value.startsWith('+') ? 11 : 10)) return;
  const number = parsePhoneNumberFromString(value, {
    defaultCountry: region,
    extract: false,
  });
  if (!number?.isValid() || '+' + number.countryCallingCode !== dial) return;
  return number.number;
}
