import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { DataSource } from 'typeorm';

import { JobSeekerSubmission } from './job-seeker.entity';
import { JobSeekerService } from './job-seeker.service';

function findEnvironmentFile(): string | undefined {
  const starts = [process.cwd(), __dirname];

  for (const start of starts) {
    let directory = start;
    for (let depth = 0; depth < 8; depth += 1) {
      const candidate = resolve(directory, '.env');
      if (existsSync(candidate)) {
        return candidate;
      }
      directory = resolve(directory, '..');
    }
  }

  return undefined;
}

function applyEnvironmentFile(path: string): void {
  const lines = readFileSync(path, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      continue;
    }
    const separator = trimmed.indexOf('=');
    if (separator <= 0) {
      continue;
    }
    const key = trimmed.slice(0, separator);
    const raw = trimmed.slice(separator + 1);
    const value = raw.replace(/^['"]|['"]$/g, '');
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

const environmentFile = findEnvironmentFile();
if (environmentFile) {
  applyEnvironmentFile(environmentFile);
}

describe('JobSeekerService persistence', () => {
  let dataSource: DataSource;
  let service: JobSeekerService;

  beforeAll(async () => {
    if (!process.env.DATABASE_URL) {
      throw new Error(`DATABASE_URL is not set (envFile=${environmentFile ?? 'none'})`);
    }
    dataSource = new DataSource({
      type: 'postgres',
      url: process.env.DATABASE_URL,
      ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : false,
      entities: [JobSeekerSubmission],
      synchronize: false,
      logging: false,
    });
    await dataSource.initialize();
    service = new JobSeekerService(dataSource.getRepository(JobSeekerSubmission));
  });

  afterAll(async () => {
    if (dataSource?.isInitialized) {
      await dataSource.destroy();
    }
  });

  it('writes an application and its resume to PostgreSQL', async () => {
    const resumeBytes = Buffer.concat([Buffer.from('%PDF-1.7'), Buffer.alloc(32, 7)]);
    const receipt = await service.create(
      {
        firstName: 'Persistence',
        lastName: 'Check',
        phone: '+12015550100',
        email: 'test@example.org',
        postalCode: '07306',
        addressLine1: '123 Main St',
        city: 'Jersey City',
        stateProvince: 'NJ',
        country: 'United States',
        workStatus: 'open',
        roles: ['warehouse'],
        experienceYears: 2.5,
        expectedHourlyPay: 19.75,
        certifications: [],
        days: ['sat', 'sun'],
        shifts: ['evening'],
        jobType: 'part',
        workAuthorized: true,
        consent: true,
      },
      {
        fileName: 'check.pdf',
        contentType: 'application/pdf',
        sizeBytes: resumeBytes.length,
        data: resumeBytes,
      },
    );

    expect(receipt.resumeStored).toBe(true);

    const repository = dataSource.getRepository(JobSeekerSubmission);
    const row = await repository
      .createQueryBuilder('s')
      .addSelect('s.resumeData')
      .where('s.id = :id', { id: receipt.id })
      .getOneOrFail();

    expect(row.roles).toEqual(['warehouse']);
    expect(row.days).toEqual(['sat', 'sun']);
    expect(row.experienceYears).toBe(2.5);
    expect(row.expectedHourlyPay).toBe(19.75);
    expect(row.email).toBe('test@example.org');
    expect(row.postalCode).toBe('07306');
    expect(row.resumeFileName).toBe('check.pdf');
    expect(row.resumeData?.equals(resumeBytes)).toBe(true);

    // The resume is not loaded by ordinary reads.
    const light = await repository.findOneByOrFail({ id: receipt.id });
    expect(light.resumeData).toBeUndefined();

    await repository.delete({ id: receipt.id });
  });
});
