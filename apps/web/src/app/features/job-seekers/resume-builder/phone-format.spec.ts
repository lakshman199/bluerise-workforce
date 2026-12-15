import { formatPhone, formatPhoneInput } from './phone-format';

describe('formatPhone', () => {
  it('puts a dash after the 3rd and 6th digit', () => {
    expect(formatPhone('2015550148')).toBe('201-555-0148');
  });

  it('adds a dash only once a digit follows it', () => {
    expect(formatPhone('201')).toBe('201');
    expect(formatPhone('2015')).toBe('201-5');
    expect(formatPhone('201555')).toBe('201-555');
    expect(formatPhone('2015550')).toBe('201-555-0');
  });

  it('drops letters and symbols and reformats older numbers', () => {
    expect(formatPhone('(201) 555-0148')).toBe('201-555-0148');
    expect(formatPhone('201abc555')).toBe('201-555');
    expect(formatPhone('')).toBe('');
  });

  it('keeps longer international numbers in the last group, up to 15 digits', () => {
    expect(formatPhone('98765432109')).toBe('987-654-32109');
    expect(formatPhone('1234567890123456789')).toBe('123-456-789012345');
  });
});

describe('formatPhoneInput', () => {
  it('keeps the cursor at the end while typing', () => {
    expect(formatPhoneInput('2015', 4)).toEqual({ value: '201-5', caret: 5 });
  });

  it('keeps the cursor after the same digit when editing in the middle', () => {
    // A digit typed after "201-": the cursor stays after it, not at the end.
    expect(formatPhoneInput('201-9555-0148', 5)).toEqual({
      value: '201-955-50148',
      caret: 5,
    });
  });

  it('lets backspace remove the digit before a dash', () => {
    expect(formatPhoneInput('201-', 4)).toEqual({ value: '201', caret: 3 });
  });
});
