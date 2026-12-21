import { randomInt } from 'node:crypto';
import { QueryFailedError } from 'typeorm';

const COMPANY_CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const COMPANY_CODE_LENGTH = 6;

/**
 * A random company code such as BR-7K3Q9M (no 0, O, 1, I or L, which look alike). The
 * `employers` table requires one; it is not shown anywhere yet.
 */
export function newCompanyCode(): string {
  let code = '';
  for (let i = 0; i < COMPANY_CODE_LENGTH; i += 1) {
    code += COMPANY_CODE_ALPHABET[randomInt(COMPANY_CODE_ALPHABET.length)];
  }
  return `BR-${code}`;
}

/** True when PostgreSQL refused a row because of a UNIQUE constraint or index. */
export function isUniqueViolation(error: unknown, constraint?: string): boolean {
  if (!(error instanceof QueryFailedError)) return false;
  const driver = error.driverError as { code?: string; constraint?: string };
  return driver.code === '23505' && (!constraint || driver.constraint === constraint);
}
