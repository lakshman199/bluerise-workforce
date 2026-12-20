import {
  COMPANY_CODE_PATTERN,
  emailDomain,
  emailMatchesDomain,
  isFreeEmailDomain,
  normalizeCompanyCode,
} from '@bluerise/shared-types';

import { emailCodeMatches, hashEmailCode, newCompanyCode, newEmailCode } from './codes';
import { companyDomainFor } from './employers.service';
import { workEmailMessage } from './employer-link.service';

describe('employer codes and domains', () => {
  it('makes company codes that are easy to read', () => {
    for (let i = 0; i < 200; i += 1) {
      expect(newCompanyCode()).toMatch(COMPANY_CODE_PATTERN);
    }
    expect(normalizeCompanyCode(' br 7k3q9m ')).toBe('BR-7K3Q9M');
    expect(normalizeCompanyCode('7K3Q9M')).toBe('BR-7K3Q9M');
    expect(normalizeCompanyCode('BR-7K3Q90')).toBeNull();
    expect(normalizeCompanyCode('')).toBeNull();
  });

  it('makes 6-digit email codes and stores only a hash that depends on the person', () => {
    const code = newEmailCode();
    expect(code).toMatch(/^\d{6}$/);
    const hash = hashEmailCode('user-1', code);
    expect(hash).not.toContain(code);
    expect(hashEmailCode('user-2', code)).not.toBe(hash);
    expect(emailCodeMatches('user-1', code, hash)).toBe(true);
    expect(emailCodeMatches('user-2', code, hash)).toBe(false);
  });

  it('matches company emails to the domain and its subdomains only', () => {
    expect(emailDomain('Daniel@Acme.com')).toBe('acme.com');
    expect(emailDomain('no-at-sign')).toBeNull();
    expect(emailMatchesDomain('daniel@acme.com', 'acme.com')).toBe(true);
    expect(emailMatchesDomain('daniel@us.acme.com', 'acme.com')).toBe(true);
    expect(emailMatchesDomain('daniel@notacme.com', 'acme.com')).toBe(false);
    expect(emailMatchesDomain('daniel@acme.com.evil.io', 'acme.com')).toBe(false);
  });

  it('never treats free email providers as a company domain', () => {
    expect(isFreeEmailDomain('gmail.com')).toBe(true);
    expect(isFreeEmailDomain('GMAIL.COM')).toBe(true);
    expect(isFreeEmailDomain('acme.com')).toBe(false);
    const base = { id: 'u', role: null, accountType: 'employer', name: '' } as const;
    expect(companyDomainFor({ ...base, email: 'a@acme.com', emailConfirmed: true })).toBe(
      'acme.com',
    );
    expect(
      companyDomainFor({ ...base, email: 'a@gmail.com', emailConfirmed: true }),
    ).toBeNull();
    expect(
      companyDomainFor({ ...base, email: 'a@acme.com', emailConfirmed: false }),
    ).toBeNull();
  });

  it('escapes the company name in the email', () => {
    const message = workEmailMessage('a@acme.com', '<b>Acme</b>', '123456');
    expect(message.subject).toBe('Your BlueRise code: 123456');
    expect(message.html).toContain('&#60;b&#62;Acme&#60;/b&#62;');
    expect(message.html).not.toContain('<b>Acme');
  });
});
