import { browserCountry, countryOfTimeZone } from './time-zone-country';

describe('countryOfTimeZone', () => {
  it('knows the country of current and older time zone names', () => {
    expect(countryOfTimeZone('America/New_York')).toBe('US');
    expect(countryOfTimeZone('America/Los_Angeles')).toBe('US');
    expect(countryOfTimeZone('Asia/Kolkata')).toBe('IN');
    expect(countryOfTimeZone('Asia/Calcutta')).toBe('IN');
    expect(countryOfTimeZone('Europe/London')).toBe('GB');
  });

  it('answers empty for zones not tied to one country', () => {
    expect(countryOfTimeZone('UTC')).toBe('');
    expect(countryOfTimeZone('Etc/GMT+5')).toBe('');
    expect(countryOfTimeZone(undefined)).toBe('');
  });
});

describe('browserCountry', () => {
  afterEach(() => vi.restoreAllMocks());

  it('reads the time zone the computer is set to', () => {
    vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({
      timeZone: 'Asia/Kolkata',
    } as Intl.ResolvedDateTimeFormatOptions);
    expect(browserCountry()).toBe('IN');
  });
});
