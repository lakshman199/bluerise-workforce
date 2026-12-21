import {
  BadGatewayException,
  HttpStatus,
  type INestApplication,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
  ValidationPipe,
  VersioningType,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import type { ParsedResume } from '@bluerise/shared-types';
import request from 'supertest';

import { FakeRepository } from '../../test/fake-repository';
import { AdminGuard } from '../auth/admin.guard';
import { SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import { type AuthUser, SupabaseAuthService } from '../auth/supabase-auth.service';
import { ResponseEnvelopeInterceptor } from '../common/interceptors/response-envelope.interceptor';
import { ResumeParserService } from '../resume-parser/resume-parser.service';
import { AdminUploadsController } from './admin-uploads.controller';
import { EmployerUploadRow } from './employer-upload.entity';
import { EmployerUploadsController } from './employer-uploads.controller';
import { EmployerUploadsService } from './employer-uploads.service';
import { EmployerRow } from './employer.entity';
import { EmployerGuard } from './employer.guard';

function person(
  id: string,
  email: string,
  accountType: AuthUser['accountType'],
  extra: Partial<AuthUser> = {},
): AuthUser {
  return {
    id,
    email,
    role: null,
    accountType,
    name: '',
    companyName: '',
    emailConfirmed: true,
    ...extra,
  };
}

// Bearer tokens in these tests are simply the keys of this map.
const PEOPLE: Record<string, AuthUser> = {
  acme: person('a0000000-0000-4000-8000-000000000001', 'jane@acme.com', 'employer', {
    companyName: 'Acme Logistics',
  }),
  bolt: person('b0000000-0000-4000-8000-000000000002', 'raj@boltfreight.com', 'employer'),
  seeker: person('c0000000-0000-4000-8000-000000000003', 'sam@gmail.com', 'job_seeker'),
  admin: person(
    'd0000000-0000-4000-8000-000000000004',
    'ops@bluerise.com',
    'job_seeker',
    {
      role: 'admin',
    },
  ),
};
const as = (who: keyof typeof PEOPLE) => ({ Authorization: `Bearer ${who}` });

function parsedResume(values: Partial<ParsedResume>): ParsedResume {
  const blank = Object.fromEntries(
    [
      'titlePrefix',
      'firstName',
      'middleName',
      'lastName',
      'preferredName',
      'phone',
      'email',
      'addressLine1',
      'addressLine2',
      'city',
      'stateProvince',
      'postalCode',
      'country',
      'professionalSummary',
      'github',
      'linkedin',
    ].map((key) => [key, null]),
  ) as unknown as ParsedResume;
  return {
    ...blank,
    workExperience: [],
    education: [],
    technicalSkills: [],
    spokenLanguages: [],
    projects: [],
    certifications: [],
    websites: [],
    ...values,
  };
}

const MARIA = parsedResume({
  firstName: 'Maria',
  lastName: 'Lopez',
  email: 'Maria.Lopez@Example.com',
  phone: '(201) 555-0148',
  city: 'Newark',
  workExperience: [
    {
      jobTitle: 'Picker',
      employer: 'Old Co',
      location: null,
      current: false,
      bullets: [],
      startDate: '2019',
      endDate: '2021',
    },
    {
      jobTitle: 'Forklift Operator',
      employer: 'Acme',
      location: null,
      current: true,
      bullets: [],
      startDate: '2021',
      endDate: null,
    },
  ],
});

describe('Employer resume uploads', () => {
  let app: INestApplication;
  let employers: FakeRepository<EmployerRow>;
  let uploads: FakeRepository<EmployerUploadRow>;
  const parser = { parse: jest.fn() };

  beforeAll(async () => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    employers = new FakeRepository<EmployerRow>({
      ownerUserId: 'employers_owner_user_id_key',
      companyCode: 'employers_company_code_key',
    });
    uploads = new FakeRepository<EmployerUploadRow>();

    const moduleRef = await Test.createTestingModule({
      controllers: [EmployerUploadsController, AdminUploadsController],
      providers: [
        EmployerUploadsService,
        SupabaseAuthGuard,
        EmployerGuard,
        AdminGuard,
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
        { provide: ResumeParserService, useValue: parser },
        { provide: getRepositoryToken(EmployerRow), useValue: employers },
        { provide: getRepositoryToken(EmployerUploadRow), useValue: uploads },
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
    employers.rows = [];
    uploads.rows = [];
    parser.parse.mockReset().mockResolvedValue(MARIA);
  });

  const server = () => app.getHttpServer();

  async function upload(
    who: keyof typeof PEOPLE,
    fileName = 'maria.pdf',
    text = 'Maria Lopez',
  ) {
    return request(server())
      .post('/api/v1/employer/uploads')
      .set(as(who))
      .send({ fileName, text });
  }

  it('is only for logged-in employers', async () => {
    await request(server()).post('/api/v1/employer/uploads').send({}).expect(401);
    const response = await upload('seeker');
    expect(response.status).toBe(403);
    expect(parser.parse).not.toHaveBeenCalled();
  });

  it('reads a resume with the parser, saves it, and creates the company on first upload', async () => {
    const response = await upload('acme');

    expect(response.status).toBe(200);
    expect(parser.parse).toHaveBeenCalledWith('Maria Lopez');
    expect(response.body.data).toMatchObject({
      fileName: 'maria.pdf',
      name: 'Maria Lopez',
      email: 'maria.lopez@example.com',
      phone: '(201) 555-0148',
      title: 'Forklift Operator',
      city: 'Newark',
      replaced: false,
    });
    expect(employers.rows).toHaveLength(1);
    expect(employers.rows[0]).toMatchObject({
      ownerUserId: PEOPLE['acme']!.id,
      companyName: 'Acme Logistics',
    });
    expect(uploads.rows[0]).toMatchObject({ resumeText: 'Maria Lopez', parsed: MARIA });
  });

  it('replaces an earlier resume with the same email instead of making a copy', async () => {
    await upload('acme', 'maria-old.pdf');
    const second = await upload('acme', 'maria-new.pdf');

    expect(second.body.data).toMatchObject({ fileName: 'maria-new.pdf', replaced: true });
    expect(uploads.rows).toHaveLength(1);
  });

  it('names a company without a sign-up company name after its email domain', async () => {
    await upload('bolt');
    expect(employers.rows[0]!.companyName).toBe('boltfreight.com');
  });

  it('passes on the parser being off or failing, and saves nothing', async () => {
    parser.parse.mockRejectedValueOnce(
      new ServiceUnavailableException('Resume parsing is unavailable.'),
    );
    expect((await upload('acme')).status).toBe(503);
    parser.parse.mockRejectedValueOnce(new BadGatewayException('Resume parsing failed.'));
    expect((await upload('acme')).status).toBe(502);
    expect(uploads.rows).toHaveLength(0);
  });

  it('refuses files instead of text, blank names and text over the limit', async () => {
    expect((await upload('acme', 'x.pdf', '%PDF-1.7 binary')).status).toBe(422);
    expect((await upload('acme', '   ', 'Maria')).status).toBe(422);
    expect((await upload('acme', 'x.pdf', 'a'.repeat(40_001))).status).toBe(422);
    expect(parser.parse).not.toHaveBeenCalled();
  });

  it('lists, searches, opens and deletes my own uploads', async () => {
    const created = (await upload('acme')).body.data as { id: string };

    const list = await request(server())
      .get('/api/v1/employer/uploads?q=forklift')
      .set(as('acme'))
      .expect(200);
    expect(list.body.data.total).toBe(1);
    const none = await request(server())
      .get('/api/v1/employer/uploads?q=100%25')
      .set(as('acme'))
      .expect(200);
    expect(none.body.data.total).toBe(0);

    const detail = await request(server())
      .get(`/api/v1/employer/uploads/${created.id}`)
      .set(as('acme'))
      .expect(200);
    expect(detail.body.data).toMatchObject({ text: 'Maria Lopez', parsed: MARIA });

    await request(server())
      .delete(`/api/v1/employer/uploads/${created.id}`)
      .set(as('acme'))
      .expect(204);
    expect(uploads.rows).toHaveLength(0);
  });

  it('answers an empty list before the first upload', async () => {
    const response = await request(server())
      .get('/api/v1/employer/uploads')
      .set(as('bolt'))
      .expect(200);
    expect(response.body.data).toEqual({ items: [], total: 0 });
    expect(employers.rows).toHaveLength(0);
  });

  it('never shows or deletes another company’s uploads', async () => {
    const acmeUpload = (await upload('acme')).body.data as { id: string };
    await upload('bolt', 'other.pdf');

    const boltList = await request(server())
      .get('/api/v1/employer/uploads')
      .set(as('bolt'))
      .expect(200);
    expect(boltList.body.data.items.map((i: { id: string }) => i.id)).not.toContain(
      acmeUpload.id,
    );
    await request(server())
      .get(`/api/v1/employer/uploads/${acmeUpload.id}`)
      .set(as('bolt'))
      .expect(404);
    await request(server())
      .delete(`/api/v1/employer/uploads/${acmeUpload.id}`)
      .set(as('bolt'))
      .expect(404);
    expect(uploads.rows).toHaveLength(2);
  });

  describe('admin', () => {
    it('is only for admins', async () => {
      await request(server()).get('/api/v1/admin/uploads').set(as('acme')).expect(403);
      await request(server()).get('/api/v1/admin/companies').set(as('acme')).expect(403);
    });

    it('lists every upload with its company, filters by company and opens one', async () => {
      const acmeUpload = (await upload('acme')).body.data as { id: string };
      await upload('bolt', 'other.pdf');
      const acme = employers.rows.find((e) => e.ownerUserId === PEOPLE['acme']!.id)!;

      const all = await request(server())
        .get('/api/v1/admin/uploads')
        .set(as('admin'))
        .expect(200);
      expect(all.body.data.total).toBe(2);

      const onlyAcme = await request(server())
        .get(`/api/v1/admin/uploads?company=${acme.id}`)
        .set(as('admin'))
        .expect(200);
      expect(onlyAcme.body.data.items).toEqual([
        expect.objectContaining({
          id: acmeUpload.id,
          company: 'Acme Logistics',
          companyId: acme.id,
          name: 'Maria Lopez',
        }),
      ]);

      const detail = await request(server())
        .get(`/api/v1/admin/uploads/${acmeUpload.id}`)
        .set(as('admin'))
        .expect(200);
      expect(detail.body.data).toMatchObject({
        company: 'Acme Logistics',
        parsed: MARIA,
      });

      const companies = await request(server())
        .get('/api/v1/admin/companies')
        .set(as('admin'))
        .expect(200);
      expect(companies.body.data).toEqual([
        { id: acme.id, name: 'Acme Logistics', uploads: 1 },
        { id: expect.any(String), name: 'boltfreight.com', uploads: 1 },
      ]);
    });

    it('rejects a company filter that is not an ID', async () => {
      await request(server())
        .get('/api/v1/admin/uploads?company=acme')
        .set(as('admin'))
        .expect(422);
    });
  });
});
