/** Longest phone number allowed worldwide without the country code (E.164 is 15 digits). */
export const PHONE_MAX_DIGITS = 15;

/**
 * Digits only, grouped 3-3-rest with dashes: "2015550148" becomes "201-555-0148". A dash
 * is only added once a digit follows it, so deleting back over a dash works naturally.
 */
export function formatPhone(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, PHONE_MAX_DIGITS);
  return [digits.slice(0, 3), digits.slice(3, 6), digits.slice(6)]
    .filter(Boolean)
    .join('-');
}

/**
 * Formats what is in a phone box and works out where the cursor should go: after the same
 * number of digits as before, so typing or deleting in the middle does not jump to the end.
 */
export function formatPhoneInput(
  value: string,
  caret: number | null,
): { value: string; caret: number } {
  const formatted = formatPhone(value);
  const digitsBefore = value.slice(0, caret ?? value.length).replace(/\D/g, '').length;
  let seen = 0;
  let position = 0;
  while (position < formatted.length && seen < digitsBefore) {
    if (/\d/.test(formatted[position])) seen++;
    position++;
  }
  return { value: formatted, caret: position };
}
