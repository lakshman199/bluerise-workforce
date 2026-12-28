import {
  HttpStatus,
  type INestApplication,
  Logger,
  UnauthorizedException,
  ValidationPipe,
  VersioningType,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import request from 'supertest';

import { FakeRepository } from '../../test/fake-repository';
import { AdminGuard } from '../auth/admin.guard';
import { SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import { type AuthUser, SupabaseAuthService } from '../auth/supabase-auth.service';
import { ResponseEnvelopeInterceptor } from '../common/interceptors/response-envelope.interceptor';
import { EmployerGuard } from '../employers/employer.guard';
import { JobSeekerSubmission } from './job-seeker.entity';
import {
  AdminTalentPoolController,
  EmployerTalentPoolController,
} from './talent-pool.controller';
import { TalentPoolService } from './talent-pool.service';

function person(id: string, accountType: AuthUser['accountType'], role: string | null) {
  return {
    id,
    email: `${id}@example.com`,
    role,
    accountType,
    name: '',
    companyName: '',
    emailConfirmed: true,
  } satisfies AuthUser;
}

const PEOPLE: Record<string, AuthUser> = {
  admin: person('a0000000-0000-4000-8000-000000000001', 'job_seeker', 'admin'),
  employer: person('b0000000-0000-4000-8000-000000000002', 'employer', null),
  seeker: person('c0000000-0000-4000-8000-000000000003', 'job_seeker', null),
};
const as = (who: string) => ({ Authorization: `Bearer ${who}` });

function submission(
  id: string,
  values: Partial<JobSeekerSubmission>,
  at: string,
): JobSeekerSubmission {
  return {
    id,
    titlePrefix: null,
    firstName: 'Maria',
    middleName: null,
    lastName: 'Lopez',
    preferredName: null,
    addressLine1: '1 Main St',
    addressLine2: null,
    city: 'Newark',
    stateProvince: 'NJ',
    country: 'United States',
    phone: '(201) 555-0148',
    email: 'maria@example.com',
    postalCode: '07102',
    workStatus: 'looking',
    roles: ['warehouse'],
    roleOther: null,
    experienceYears: 3,
    expectedHourlyPay: 20,
    certifications: [],
    certificationOther: null,
    languages: 'English',
    days: [],
    shifts: [],
    jobType: 'full',
    earliestStart: null,
    travelMiles: 10,
    hasCar: true,
    workAuthorized: true,
    resumeFileName: null,
    resumeContentType: null,
    resumeSizeBytes: null,
    resumeData: null,
    consentedAt: new Date(at),
    sourceIpHash: 'hash',
    userAgent: 'agent',
    status: 'received',
    createdAt: new Date(at),
    updatedAt: new Date(at),
    ...values,
  } as JobSeekerSubmission;
}

describe('Talent pool for admins and employers', () => {
  let app: INestApplication;
  const rows = new FakeRepository<JobSeekerSubmission>();

  beforeAll(async () => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    const moduleRef = await Test.createTestingModule({
      controllers: [AdminTalentPoolController, EmployerTalentPoolController],
      providers: [
        TalentPoolService,
        SupabaseAuthGuard,
        AdminGuard,
        EmployerGuard,
        {
          provide: SupabaseAuthService,
          useValue: {
            verify: async (token: string) => {
              const user = PEOPLE[token];
              if (!user) throw new UnauthorizedException();
              return user;
            },
          },
        },
        { provide: getRepositoryToken(JobSeekerSubmission), useValue: rows },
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
        errorHttpStatusCode: HttpStatus.UNPROCESSABLE_ENTITY,
      }),
    );
    app.useGlobalInterceptors(new ResponseEnvelopeInterceptor());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    jest.restoreAllMocks();
  });

  beforeEach(() => {
    rows.rows = [
      submission('11111111-1111-4111-8111-111111111111', {}, '2026-12-01T10:00:00Z'),
      submission(
        '22222222-2222-4222-8222-222222222222',
        {
          firstName: 'Raj',
          lastName: 'Patel',
          email: 'raj@example.com',
          city: 'Pune',
          resumeFileName: 'raj resume.pdf',
          resumeContentType: 'application/pdf',
          resumeData: Buffer.from('%PDF-1.7'),
        },
        '2026-12-20T10:00:00Z',
      ),
    ];
  });

  const server = () => app.getHttpServer();

  it('is only for admins and employers', async () => {
    await request(server()).get('/api/v1/admin/talent-pool').expect(401);
    await request(server())
      .get('/api/v1/admin/talent-pool')
      .set(as('employer'))
      .expect(403);
    await request(server())
      .get('/api/v1/employer/talent-pool')
      .set(as('seeker'))
      .expect(403);
  });

  for (const [who, base] of [
    ['admin', '/api/v1/admin/talent-pool'],
    ['employer', '/api/v1/employer/talent-pool'],
  ] as const) {
    it(`lists and searches sign-ups, newest first (${who})`, async () => {
      const all = await request(server()).get(base).set(as(who)).expect(200);
      expect(all.body.data.total).toBe(2);
      expect(all.body.data.items[0]).toMatchObject({
        name: 'Raj Patel',
        city: 'Pune',
        hasResume: true,
      });
      const pune = await request(server()).get(`${base}?q=pune`).set(as(who)).expect(200);
      expect(pune.body.data.items.map((i: { name: string }) => i.name)).toEqual([
        'Raj Patel',
      ]);
    });

    it(`opens one in full, without network details (${who})`, async () => {
      const detail = await request(server())
        .get(`${base}/11111111-1111-4111-8111-111111111111`)
        .set(as(who))
        .expect(200);
      expect(detail.body.data).toMatchObject({
        name: 'Maria Lopez',
        addressLine1: '1 Main St',
        phone: '(201) 555-0148',
        hasResume: false,
      });
      expect(detail.body.data).not.toHaveProperty('sourceIpHash');
      expect(detail.body.data).not.toHaveProperty('userAgent');
      expect(detail.body.data).not.toHaveProperty('resumeData');
    });

    it(`downloads the resume file, or 404 without one (${who})`, async () => {
      const file = await request(server())
        .get(`${base}/22222222-2222-4222-8222-222222222222/resume`)
        .set(as(who))
        .expect(200);
      expect(file.headers['content-type']).toContain('application/pdf');
      expect(file.headers['content-disposition']).toBe(
        'attachment; filename="raj resume.pdf"',
      );
      await request(server())
        .get(`${base}/11111111-1111-4111-8111-111111111111/resume`)
        .set(as(who))
        .expect(404);
    });
  }
});
