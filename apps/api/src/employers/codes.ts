import { COMPANY_CODE_ALPHABET, COMPANY_CODE_LENGTH } from '@bluerise/shared-types';
import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import { QueryFailedError } from 'typeorm';

/** A new random company code such as BR-7K3Q9M (about 887 million possibilities). */
export function newCompanyCode(): string {
  let code = '';
  for (let i = 0; i < COMPANY_CODE_LENGTH; i += 1) {
    code += COMPANY_CODE_ALPHABET[randomInt(COMPANY_CODE_ALPHABET.length)];
  }
  return `BR-${code}`;
}

/** A new 6-digit code for the work email check, e.g. "048213". */
export function newEmailCode(): string {
  return randomInt(1_000_000).toString().padStart(6, '0');
}

/**
 * What is stored instead of the code. The user ID is mixed in so the same code for two
 * people gives two different hashes.
 */
export function hashEmailCode(userId: string, code: string): string {
  return createHash('sha256').update(`${userId}:${code}`).digest('hex');
}

export function emailCodeMatches(
  userId: string,
  code: string,
  storedHash: string,
): boolean {
  const given = Buffer.from(hashEmailCode(userId, code), 'hex');
  const stored = Buffer.from(storedHash, 'hex');
  return given.length === stored.length && timingSafeEqual(given, stored);
}

/** True when PostgreSQL refused a row because of a UNIQUE constraint. */
export function isUniqueViolation(error: unknown, constraint?: string): boolean {
  if (!(error instanceof QueryFailedError)) return false;
  const driver = error.driverError as { code?: string; constraint?: string };
  return driver.code === '23505' && (!constraint || driver.constraint === constraint);
}
