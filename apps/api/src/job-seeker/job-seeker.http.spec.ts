import {
  type INestApplication,
  Logger,
  ValidationPipe,
  VersioningType,
} from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { getRepositoryToken } from '@nestjs/typeorm';
import request from 'supertest';

import { JobSeekerController } from './job-seeker.controller';
import { JobSeekerSubmission } from './job-seeker.entity';
import { JobSeekerService } from './job-seeker.service';

const validApplication = {
  firstName: 'Maria',
  lastName: 'Lopez',
  phone: '+12015550147',
  titlePrefix: 'Ms.',
  middleName: 'Lou',
  preferredName: 'Mia',
  addressLine2: 'Apt 2',
  email: 'Maria@Example.com',
  postalCode: '07306',
  addressLine1: '123 Main St',
  city: 'Jersey City',
  stateProvince: 'NJ',
  country: 'United States',
  workStatus: 'looking',
  roles: ['linecook', 'other'],
  roleOther: 'Baker',
  experienceYears: 3,
  expectedHourlyPay: 18.5,
  certifications: ['food'],
  languages: 'English, Spanish',
  days: ['mon', 'tue', 'sat'],
  shifts: ['morning'],
  jobType: 'either',
  earliestStart: '2027-01-04',
  travelMiles: 10,
  hasCar: true,
  workAuthorized: true,
  consent: true,
};

const pdf = Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.alloc(200, 0x20)]);

describe('POST /api/v1/job-seekers', () => {
  let app: INestApplication;
  let saved: Partial<JobSeekerSubmission>[];

  beforeAll(async () => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    saved = [];
    const moduleRef = await Test.createTestingModule({
      controllers: [JobSeekerController],
      providers: [
        JobSeekerService,
        {
          provide: getRepositoryToken(JobSeekerSubmission),
          useValue: {
            create: (value: Partial<JobSeekerSubmission>) => value,
            save: async (value: Partial<JobSeekerSubmission>) => {
              saved.push(value);
              return {
                ...value,
                id: '22222222-2222-4222-8222-222222222222',
                createdAt: new Date(),
              };
            },
          },
        },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    jest.restoreAllMocks();
  });

  beforeEach(() => {
    saved.length = 0;
  });

  it('stores a full application with a PDF resume', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/job-seekers')
      .field('application', JSON.stringify(validApplication))
      .attach('resume', pdf, {
        filename: 'Maria Resume.pdf',
        contentType: 'application/pdf',
      })
      .expect(201);

    expect(response.body).toEqual(
      expect.objectContaining({ stored: true, resumeStored: true }),
    );
    expect(saved).toHaveLength(1);
    expect(saved[0]).toEqual(
      expect.objectContaining({
        email: 'maria@example.com',
        titlePrefix: 'Ms.',
        middleName: 'Lou',
        preferredName: 'Mia',
        addressLine2: 'Apt 2',
        postalCode: '07306',
        addressLine1: '123 Main St',
        city: 'Jersey City',
        stateProvince: 'NJ',
        country: 'United States',
        roleOther: 'Baker',
        resumeFileName: 'Maria Resume.pdf',
        resumeContentType: 'application/pdf',
        resumeSizeBytes: pdf.length,
      }),
    );
    expect(Buffer.isBuffer(saved[0]?.resumeData)).toBe(true);
  });

  it('stores an application without a resume', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/job-seekers')
      .field('application', JSON.stringify(validApplication))
      .expect(201);

    expect(response.body.resumeStored).toBe(false);
    expect(saved[0]?.resumeData).toBeNull();
  });

  it('stores an application without certificates, days, or shifts', async () => {
    const { certifications: _c, days: _d, shifts: _s, ...withoutThem } = validApplication;
    await request(app.getHttpServer())
      .post('/api/v1/job-seekers')
      .field('application', JSON.stringify(withoutThem))
      .expect(201);

    expect(saved[0]).toEqual(
      expect.objectContaining({ certifications: [], days: [], shifts: [] }),
    );
  });

  it('rejects a file that only pretends to be a PDF', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/job-seekers')
      .field('application', JSON.stringify(validApplication))
      .attach('resume', Buffer.from('MZ not a pdf'), {
        filename: 'resume.pdf',
        contentType: 'application/pdf',
      })
      .expect(400);
    expect(saved).toHaveLength(0);
  });

  it('rejects a resume over 4 MB', async () => {
    const big = Buffer.concat([Buffer.from('%PDF-'), Buffer.alloc(4 * 1024 * 1024)]);
    await request(app.getHttpServer())
      .post('/api/v1/job-seekers')
      .field('application', JSON.stringify(validApplication))
      .attach('resume', big, { filename: 'big.pdf', contentType: 'application/pdf' })
      .expect(413);
    expect(saved).toHaveLength(0);
  });

  it('rejects missing required answers and unknown fields', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/job-seekers')
      .field(
        'application',
        JSON.stringify({
          ...validApplication,
          postalCode: '7306',
          roles: [],
          consent: false,
          extra: 1,
        }),
      )
      .expect(400);

    const text = JSON.stringify(response.body);
    expect(text).toContain('postalCode');
    expect(text).toContain('consent');
    expect(saved).toHaveLength(0);
  });

  it('requires the other-role description when Other is chosen', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/job-seekers')
      .field('application', JSON.stringify({ ...validApplication, roleOther: '' }))
      .expect(400);
  });

  it('rejects a body that is not JSON', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/job-seekers')
      .field('application', 'not json')
      .expect(400);
  });
});

describe('POST /api/v1/job-seekers rate limit', () => {
  it('allows five applications a minute from one address, then refuses', async () => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    const moduleRef = await Test.createTestingModule({
      imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100 }])],
      controllers: [JobSeekerController],
      providers: [
        JobSeekerService,
        { provide: APP_GUARD, useClass: ThrottlerGuard },
        {
          provide: getRepositoryToken(JobSeekerSubmission),
          useValue: {
            create: (value: Partial<JobSeekerSubmission>) => value,
            save: async (value: Partial<JobSeekerSubmission>) => ({
              ...value,
              id: '33333333-3333-4333-8333-333333333333',
              createdAt: new Date(),
            }),
          },
        },
      ],
    }).compile();
    const app = moduleRef.createNestApplication();
    app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
    await app.init();

    const send = () =>
      request(app.getHttpServer())
        .post('/v1/job-seekers')
        .field('application', JSON.stringify(validApplication));

    for (let i = 0; i < 5; i += 1) {
      await send().expect(201);
    }
    await send().expect(429);

    await app.close();
    jest.restoreAllMocks();
  });
});
