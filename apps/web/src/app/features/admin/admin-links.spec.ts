import { formatDate, safeVideoLink } from './admin-links';

describe('safeVideoLink', () => {
  it('links web addresses and common video sites typed without https', () => {
    expect(safeVideoLink(' https://youtu.be/abc ')).toBe('https://youtu.be/abc');
    expect(safeVideoLink('youtube.com/watch?v=abc')).toBe(
      'https://youtube.com/watch?v=abc',
    );
  });

  it('never links anything else', () => {
    expect(safeVideoLink('javascript:alert(1)')).toBeNull();
    expect(safeVideoLink('my video')).toBeNull();
    expect(safeVideoLink('')).toBeNull();
  });
});

describe('formatDate', () => {
  it('writes a short date, with the time when asked', () => {
    expect(formatDate('2026-12-15T12:00:00.000Z')).toMatch(/^Dec 1[45], 2026$/);
    expect(formatDate('2026-12-15T12:00:00.000Z', true)).toMatch(
      /^Dec 1[45], 2026, \d{1,2}:00 [AP]M$/,
    );
    expect(formatDate('not a date')).toBe('');
  });
});
