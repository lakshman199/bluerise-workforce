import { safeReturnUrl } from './auth.guards';

describe('safeReturnUrl', () => {
  it('follows paths on this site', () => {
    expect(safeReturnUrl('/job-seekers/apply')).toBe('/job-seekers/apply');
  });

  it('refuses links to other websites and falls back to the home page', () => {
    expect(safeReturnUrl('https://evil.example')).toBe('/');
    expect(safeReturnUrl('//evil.example')).toBe('/');
    expect(safeReturnUrl('/\\evil.example')).toBe('/');
    expect(safeReturnUrl(null)).toBe('/');
  });
});
