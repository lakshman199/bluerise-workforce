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
import { AppConfigService } from '../config/app-config.service';
import { EmailService, type OutgoingEmail } from '../email/email.service';
import { ResumeParserService } from '../resume-parser/resume-parser.service';
import { PhotoStorageService } from '../resumes/photo-storage.service';
import { SavedResumeRow } from '../resumes/saved-resume.entity';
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
  let resumes: FakeRepository<SavedResumeRow>;
  const parser = { parse: jest.fn() };
  const email = {
    enabled: true,
    send: jest.fn<Promise<boolean>, [OutgoingEmail]>(),
  };
  const photos = { get: jest.fn() };
  const config = {
    app: { frontendUrl: 'https://bluerise.example' },
    isProductionLike: true,
  };

  beforeAll(async () => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    employers = new FakeRepository<EmployerRow>({
      ownerUserId: 'employers_owner_user_id_key',
      companyCode: 'employers_company_code_key',
    });
    uploads = new FakeRepository<EmployerUploadRow>();
    resumes = new FakeRepository<SavedResumeRow>();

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
        { provide: getRepositoryToken(SavedResumeRow), useValue: resumes },
        { provide: EmailService, useValue: email },
        { provide: PhotoStorageService, useValue: photos },
        { provide: AppConfigService, useValue: config },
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
    resumes.rows = [];
    parser.parse.mockReset().mockResolvedValue(MARIA);
    email.enabled = true;
    email.send.mockReset().mockResolvedValue(true);
    photos.get.mockReset();
    config.app.frontendUrl = 'https://bluerise.example';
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

  describe('invitation emails', () => {
    it('emails the person once with a sign-up link, and shows when', async () => {
      const first = await upload('acme');

      expect(email.send).toHaveBeenCalledTimes(1);
      const sent = email.send.mock.calls[0]![0];
      expect(sent.to).toBe('maria.lopez@example.com');
      expect(sent.subject).toBe('Your BlueRise profile is ready to finish');
      expect(sent.text).toContain('Hi Maria,');
      expect(sent.text).toContain('Acme Logistics shared your resume');
      expect(sent.text).toContain(
        'https://bluerise.example/sign-up?email=maria.lopez%40example.com&type=job_seeker&returnUrl=%2Fjob-seekers%2Fresume-builder',
      );
      expect(sent.idempotencyKey).toBe(`employer-upload-invite-${first.body.data.id}`);
      expect(first.body.data.invitedAt).toEqual(expect.any(String));
      expect(first.body.data.invitedNow).toBe(true);
      expect(first.body.data.profileComplete).toBe(false);

      // Uploading the same person again does not email them again.
      const again = await upload('acme', 'maria-new.pdf');
      expect(email.send).toHaveBeenCalledTimes(1);
      expect(again.body.data).toMatchObject({ invitedNow: false, replaced: true });
    });

    it('escapes names in the email', async () => {
      parser.parse.mockResolvedValue({ ...MARIA, firstName: '<b>Maria</b>' });
      await upload('acme');
      expect(email.send.mock.calls[0]![0].html).toContain('Hi &lt;b&gt;Maria&lt;/b&gt;,');
    });

    it('saves the upload without emailing when there is no email, sending is off or fails', async () => {
      parser.parse.mockResolvedValueOnce({ ...MARIA, email: null });
      const noAddress = await upload('acme', 'no-email.pdf');
      expect(noAddress.status).toBe(200);
      expect(email.send).not.toHaveBeenCalled();

      email.enabled = false;
      expect((await upload('acme')).body.data.invitedAt).toBeNull();
      expect(email.send).not.toHaveBeenCalled();

      // Switched on later: the next upload of the same person sends it.
      email.enabled = true;
      email.send.mockResolvedValueOnce(false);
      expect((await upload('acme')).body.data.invitedAt).toBeNull();
      expect((await upload('acme')).body.data.invitedAt).toEqual(expect.any(String));
      expect(uploads.rows).toHaveLength(2);
    });

    it('never sends a localhost link from production', async () => {
      config.app.frontendUrl = 'http://localhost:4200';
      expect((await upload('acme')).status).toBe(200);
      expect(email.send).not.toHaveBeenCalled();
    });

    it('does not email someone who already logged in with that email', async () => {
      await upload('acme');
      uploads.rows[0]!.userId = PEOPLE['seeker']!.id;
      uploads.rows[0]!.invitedAt = null;
      email.send.mockClear();
      await upload('acme');
      expect(email.send).not.toHaveBeenCalled();
    });
  });

  describe('the person’s own BlueRise resume', () => {
    const SEEKER_ID = PEOPLE['seeker']!.id;

    async function linkedUpload() {
      const created = (await upload('acme')).body.data as { id: string };
      uploads.rows[0]!.userId = SEEKER_ID;
      await resumes.save({
        userId: SEEKER_ID,
        data: { first: 'Maria', pitch: 'Hello' },
        photoPath: `${SEEKER_ID}/photo`,
      });
      return created.id;
    }

    it('shows as complete in the list and replaces the upload in the detail', async () => {
      const id = await linkedUpload();

      const list = await request(server())
        .get('/api/v1/employer/uploads')
        .set(as('acme'))
        .expect(200);
      expect(list.body.data.items[0]).toMatchObject({ id, profileComplete: true });

      const detail = await request(server())
        .get(`/api/v1/employer/uploads/${id}`)
        .set(as('acme'))
        .expect(200);
      expect(detail.body.data.profile).toEqual({
        resumeId: resumes.rows[0]!.id,
        resume: { first: 'Maria', pitch: 'Hello' },
        updatedAt: expect.any(String),
        hasPhoto: true,
      });
    });

    it('serves its photo to that employer only', async () => {
      const id = await linkedUpload();
      photos.get.mockResolvedValue({
        contentType: 'image/jpeg',
        data: Buffer.from('jpg'),
      });

      const response = await request(server())
        .get(`/api/v1/employer/uploads/${id}/photo`)
        .set(as('acme'))
        .expect(200);
      expect(response.headers['content-type']).toContain('image/jpeg');
      expect(photos.get).toHaveBeenCalledWith(`${SEEKER_ID}/photo`);

      await request(server())
        .get(`/api/v1/employer/uploads/${id}/photo`)
        .set(as('bolt'))
        .expect(404);
    });

    it('falls back to the upload once the person deletes their resume', async () => {
      const id = await linkedUpload();
      resumes.rows = [];

      const detail = await request(server())
        .get(`/api/v1/employer/uploads/${id}`)
        .set(as('acme'))
        .expect(200);
      expect(detail.body.data.profile).toBeNull();
      await request(server())
        .get(`/api/v1/employer/uploads/${id}/photo`)
        .set(as('acme'))
        .expect(404);
    });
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
