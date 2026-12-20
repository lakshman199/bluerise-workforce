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
import { ResponseEnvelopeInterceptor } from '../common/interceptors/response-envelope.interceptor';
import { SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import { type AuthUser, SupabaseAuthService } from '../auth/supabase-auth.service';
import { AppConfigService } from '../config/app-config.service';
import { EmailService } from '../email/email.service';
import { PhotoStorageService } from '../resumes/photo-storage.service';
import { SavedResumeRow } from '../resumes/saved-resume.entity';
import { hashEmailCode } from './codes';
import { EmployerLinkController } from './employer-link.controller';
import { EmployerLinkService } from './employer-link.service';
import { AdminGuard } from '../auth/admin.guard';
import { AdminEmployersController } from './admin-employers.controller';
import { AdminEmployersService } from './admin-employers.service';
import { CandidateRequestRow } from './candidate-request.entity';
import { EmployerTalentController } from './employer-talent.controller';
import { EmployerTalentService } from './employer-talent.service';
import { EmployerMemberRow } from './employer-member.entity';
import { EmployerRow } from './employer.entity';
import { EmployerGuard } from './employer.guard';
import { EmployersController } from './employers.controller';
import { EmployersService } from './employers.service';
import { WorkEmailCodeRow } from './work-email-code.entity';

function person(
  id: string,
  email: string,
  accountType: AuthUser['accountType'],
): AuthUser {
  return { id, email, role: null, accountType, name: id, emailConfirmed: true };
}

// Bearer tokens in these tests are simply the keys of this map.
const PEOPLE: Record<string, AuthUser> = {
  acme: person('a0000000-0000-4000-8000-000000000001', 'jane@acme.com', 'employer'),
  bolt: person('b0000000-0000-4000-8000-000000000002', 'raj@boltfreight.com', 'employer'),
  gmailBoss: person('c0000000-0000-4000-8000-000000000003', 'boss@gmail.com', 'employer'),
  daniel: person(
    'd0000000-0000-4000-8000-000000000004',
    'daniel@gmail.com',
    'job_seeker',
  ),
  maria: person('e0000000-0000-4000-8000-000000000005', 'maria@yahoo.com', 'job_seeker'),
  sam: person('f0000000-0000-4000-8000-000000000006', 'sam@acme.com', 'job_seeker'),
  admin: {
    ...person('a1000000-0000-4000-8000-000000000007', 'ops@bluerise.com', 'job_seeker'),
    role: 'admin',
  },
};
const as = (who: keyof typeof PEOPLE) => ({ Authorization: `Bearer ${who}` });

describe('Employer companies and worker links', () => {
  let app: INestApplication;
  let employers: FakeRepository<EmployerRow>;
  let members: FakeRepository<EmployerMemberRow>;
  let codes: FakeRepository<WorkEmailCodeRow>;
  let resumes: FakeRepository<SavedResumeRow>;
  let requests: FakeRepository<CandidateRequestRow>;
  const photos = { get: jest.fn() };
  const email = { enabled: true, send: jest.fn() };
  const config = { isProductionLike: true };

  beforeAll(async () => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    employers = new FakeRepository<EmployerRow>({
      ownerUserId: 'employers_owner_user_id_key',
      companyCode: 'employers_company_code_key',
      emailDomain: 'employers_email_domain_key',
    });
    members = new FakeRepository<EmployerMemberRow>({
      userId: 'employer_members_user_id_key',
    });
    codes = new FakeRepository<WorkEmailCodeRow>();
    resumes = new FakeRepository<SavedResumeRow>();
    requests = new FakeRepository<CandidateRequestRow>();

    const moduleRef = await Test.createTestingModule({
      controllers: [
        EmployersController,
        EmployerLinkController,
        EmployerTalentController,
        AdminEmployersController,
      ],
      providers: [
        EmployersService,
        EmployerLinkService,
        EmployerTalentService,
        AdminEmployersService,
        AdminGuard,
        SupabaseAuthGuard,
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
        { provide: getRepositoryToken(EmployerRow), useValue: employers },
        { provide: getRepositoryToken(EmployerMemberRow), useValue: members },
        { provide: getRepositoryToken(WorkEmailCodeRow), useValue: codes },
        { provide: getRepositoryToken(SavedResumeRow), useValue: resumes },
        { provide: getRepositoryToken(CandidateRequestRow), useValue: requests },
        { provide: PhotoStorageService, useValue: photos },
        { provide: EmailService, useValue: email },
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
    members.rows = [];
    codes.rows = [];
    resumes.rows = [];
    requests.rows = [];
    photos.get.mockReset().mockResolvedValue(null);
    email.enabled = true;
    email.send.mockReset().mockResolvedValue(undefined);
  });

  const server = () => app.getHttpServer();

  async function createCompany(who: keyof typeof PEOPLE, companyName: string) {
    const response = await request(server())
      .put('/api/v1/employer/company')
      .set(as(who))
      .send({ companyName, website: 'example.com', state: 'NJ' })
      .expect(200);
    return response.body.data as { companyCode: string; emailDomain: string | null };
  }

  /** Sends a work email code and returns the code from the "email". */
  async function sendCode(
    who: keyof typeof PEOPLE,
    companyCode: string,
    workEmail: string,
  ) {
    await request(server())
      .post('/api/v1/employer-link/work-email')
      .set(as(who))
      .send({ companyCode, workEmail })
      .expect(200);
    const sent = email.send.mock.calls.at(-1)?.[0] as { subject: string };
    return /(\d{6})/.exec(sent.subject)?.[1] ?? '';
  }

  describe('company profile', () => {
    it('needs a login and an employer account', async () => {
      await request(server()).get('/api/v1/employer/company').expect(401);
      await request(server())
        .get('/api/v1/employer/company')
        .set(as('daniel'))
        .expect(403);
      await request(server())
        .put('/api/v1/employer/company')
        .set(as('daniel'))
        .send({ companyName: 'Not mine' })
        .expect(403);
      expect(employers.rows).toHaveLength(0);
    });

    it('answers null before the profile exists', async () => {
      const response = await request(server())
        .get('/api/v1/employer/company')
        .set(as('acme'))
        .expect(200);
      expect(response.body).toEqual({ data: null });
    });

    it('creates the profile with a random code and the domain of the verified login email', async () => {
      const company = await createCompany('acme', 'Acme Logistics');

      expect(company.companyCode).toMatch(/^BR-[2-9A-HJKMNP-Z]{6}$/);
      expect(company).toMatchObject({
        companyName: 'Acme Logistics',
        website: 'https://example.com',
        state: 'NJ',
        emailDomain: 'acme.com',
        domainStatus: 'on',
      });
    });

    it('updates the profile but keeps the code and domain', async () => {
      const first = await createCompany('acme', 'Acme Logistics');
      const response = await request(server())
        .put('/api/v1/employer/company')
        .set(as('acme'))
        .send({
          companyName: 'Acme Logistics LLC',
          companySize: '51-200',
          about: 'Warehouses',
        })
        .expect(200);

      expect(response.body.data).toMatchObject({
        companyName: 'Acme Logistics LLC',
        companySize: '51-200',
        companyCode: first.companyCode,
        emailDomain: 'acme.com',
      });
      expect(employers.rows).toHaveLength(1);
    });

    it('never uses a free email provider as the company domain', async () => {
      const company = await createCompany('gmailBoss', 'Corner Diner');
      expect(company).toMatchObject({ emailDomain: null, domainStatus: 'free_email' });
    });

    it('cannot take the domain from an unverified login email', async () => {
      PEOPLE.bolt = { ...PEOPLE.bolt!, emailConfirmed: false };
      try {
        const company = await createCompany('bolt', 'Bolt Freight');
        expect(company.emailDomain).toBeNull();
      } finally {
        PEOPLE.bolt = { ...PEOPLE.bolt!, emailConfirmed: true };
      }
    });

    it('checks the fields', async () => {
      const response = await request(server())
        .put('/api/v1/employer/company')
        .set(as('acme'))
        .send({ companyName: '  ', companySize: 'huge', state: 'XX' })
        .expect(422);
      expect(response.body.message).toEqual(
        expect.arrayContaining(['Enter your company name.', 'Choose a US state.']),
      );
      await request(server())
        .put('/api/v1/employer/company')
        .set(as('acme'))
        .send({ companyName: 'Acme', website: 'not a website' })
        .expect(422);
    });
  });

  describe('while email sending is off (no RESEND_API_KEY)', () => {
    it('offers only approval: no domain in the lookup, email_off for the employer', async () => {
      email.enabled = false;
      const company = await createCompany('acme', 'Acme Logistics');
      expect(company).toMatchObject({
        emailDomain: 'acme.com',
        domainStatus: 'email_off',
      });

      const lookup = await request(server())
        .post('/api/v1/employer-link/lookup')
        .set(as('sam'))
        .send({ companyCode: company.companyCode })
        .expect(200);
      expect(lookup.body.data).toEqual({
        companyCode: company.companyCode,
        companyName: 'Acme Logistics',
        emailDomain: null,
      });

      await request(server())
        .post('/api/v1/employer-link/request')
        .set(as('sam'))
        .send({ companyCode: company.companyCode })
        .expect(200);
      expect(members.rows[0]).toMatchObject({ status: 'pending' });
    });
  });

  describe('work email check', () => {
    it('links a worker whose company email matches the domain', async () => {
      const { companyCode } = await createCompany('acme', 'Acme Logistics');

      const lookup = await request(server())
        .post('/api/v1/employer-link/lookup')
        .set(as('daniel'))
        .send({ companyCode: companyCode.toLowerCase().replace('-', ' ') })
        .expect(200);
      expect(lookup.body.data).toEqual({
        companyCode,
        companyName: 'Acme Logistics',
        emailDomain: 'acme.com',
      });

      const code = await sendCode('daniel', companyCode, 'Daniel@Acme.com');
      expect(email.send).toHaveBeenCalledWith(
        expect.objectContaining({ to: 'daniel@acme.com' }),
      );
      // Only a hash of the code is stored.
      expect(codes.rows[0]!.codeHash).toBe(hashEmailCode(PEOPLE.daniel!.id, code));
      expect(JSON.stringify(codes.rows)).not.toContain(`"${code}"`);

      const confirmed = await request(server())
        .post('/api/v1/employer-link/work-email/confirm')
        .set(as('daniel'))
        .send({ companyCode, workEmail: 'daniel@acme.com', code })
        .expect(200);
      expect(confirmed.body.data).toMatchObject({
        companyName: 'Acme Logistics',
        status: 'active',
        method: 'work_email',
        workEmail: 'daniel@acme.com',
      });
      expect(codes.rows).toHaveLength(0);
    });

    it('refuses an email at another domain', async () => {
      const { companyCode } = await createCompany('acme', 'Acme Logistics');
      const response = await request(server())
        .post('/api/v1/employer-link/work-email')
        .set(as('daniel'))
        .send({ companyCode, workEmail: 'daniel@acme.com.evil.io' })
        .expect(422);
      expect(response.body.message).toEqual([
        'Use your company email ending in @acme.com.',
      ]);
      expect(email.send).not.toHaveBeenCalled();
    });

    it('needs no email when the verified login email is already the company email', async () => {
      const { companyCode } = await createCompany('acme', 'Acme Logistics');
      const response = await request(server())
        .post('/api/v1/employer-link/work-email')
        .set(as('sam'))
        .send({ companyCode, workEmail: 'sam@acme.com' })
        .expect(200);
      expect(response.body.data).toMatchObject({
        status: 'active',
        method: 'work_email',
      });
      expect(email.send).not.toHaveBeenCalled();
    });

    it('rejects a wrong code, and stops after five wrong tries', async () => {
      const { companyCode } = await createCompany('acme', 'Acme Logistics');
      const code = await sendCode('daniel', companyCode, 'daniel@acme.com');
      const wrong = code === '000000' ? '111111' : '000000';
      const confirm = (value: string) =>
        request(server())
          .post('/api/v1/employer-link/work-email/confirm')
          .set(as('daniel'))
          .send({ companyCode, workEmail: 'daniel@acme.com', code: value });

      for (let i = 0; i < 5; i += 1) {
        const response = await confirm(wrong).expect(422);
        expect(response.body.message).toEqual([
          'That code is not right. Check the email.',
        ]);
      }
      // Even the right code no longer works.
      await confirm(code).expect(422);
      expect(members.rows).toHaveLength(0);
    });

    it('rejects an expired code', async () => {
      const { companyCode } = await createCompany('acme', 'Acme Logistics');
      const code = await sendCode('daniel', companyCode, 'daniel@acme.com');
      codes.rows[0]!.expiresAt = new Date(Date.now() - 1000);
      await request(server())
        .post('/api/v1/employer-link/work-email/confirm')
        .set(as('daniel'))
        .send({ companyCode, workEmail: 'daniel@acme.com', code })
        .expect(422);
    });

    it('makes people wait between codes', async () => {
      const { companyCode } = await createCompany('acme', 'Acme Logistics');
      await sendCode('daniel', companyCode, 'daniel@acme.com');
      await request(server())
        .post('/api/v1/employer-link/work-email')
        .set(as('daniel'))
        .send({ companyCode, workEmail: 'daniel@acme.com' })
        .expect(429);
      expect(email.send).toHaveBeenCalledTimes(1);
    });

    it('is off for companies without a domain', async () => {
      const { companyCode } = await createCompany('gmailBoss', 'Corner Diner');
      await request(server())
        .post('/api/v1/employer-link/work-email')
        .set(as('daniel'))
        .send({ companyCode, workEmail: 'daniel@gmail.com' })
        .expect(409);
    });

    it('answers 503 on production when sending emails is not set up', async () => {
      email.enabled = false;
      const { companyCode } = await createCompany('acme', 'Acme Logistics');
      await request(server())
        .post('/api/v1/employer-link/work-email')
        .set(as('daniel'))
        .send({ companyCode, workEmail: 'daniel@acme.com' })
        .expect(503);
    });

    it('says when a company code does not exist', async () => {
      await request(server())
        .post('/api/v1/employer-link/lookup')
        .set(as('daniel'))
        .send({ companyCode: 'BR-222222' })
        .expect(404);
      await request(server())
        .post('/api/v1/employer-link/lookup')
        .set(as('daniel'))
        .send({ companyCode: 'hello' })
        .expect(404);
    });
  });

  describe('employer approval', () => {
    it('lets a worker without a company email ask, and the employer approve', async () => {
      const { companyCode } = await createCompany('acme', 'Acme Logistics');
      const asked = await request(server())
        .post('/api/v1/employer-link/request')
        .set(as('maria'))
        .send({ companyCode })
        .expect(200);
      expect(asked.body.data).toMatchObject({
        status: 'pending',
        method: 'employer_approval',
      });

      const list = await request(server())
        .get('/api/v1/employer/members')
        .set(as('acme'))
        .expect(200);
      expect(list.body.data).toEqual([
        expect.objectContaining({
          name: PEOPLE.maria!.id,
          loginEmail: 'maria@yahoo.com',
          status: 'pending',
        }),
      ]);

      const memberId = (list.body.data as { id: string }[])[0]!.id;
      await request(server())
        .post(`/api/v1/employer/members/${memberId}/approve`)
        .set(as('acme'))
        .expect(200);

      const mine = await request(server())
        .get('/api/v1/employer-link/me')
        .set(as('maria'))
        .expect(200);
      expect(mine.body.data).toMatchObject({
        companyName: 'Acme Logistics',
        status: 'active',
      });
    });

    it('lets the worker leave', async () => {
      const { companyCode } = await createCompany('acme', 'Acme Logistics');
      await request(server())
        .post('/api/v1/employer-link/request')
        .set(as('maria'))
        .send({ companyCode })
        .expect(200);
      await request(server())
        .delete('/api/v1/employer-link/me')
        .set(as('maria'))
        .expect(204);
      const mine = await request(server())
        .get('/api/v1/employer-link/me')
        .set(as('maria'))
        .expect(200);
      expect(mine.body).toEqual({ data: null });
    });

    it('refuses joining your own company, or a second one', async () => {
      const acme = await createCompany('acme', 'Acme Logistics');
      const bolt = await createCompany('bolt', 'Bolt Freight');
      await request(server())
        .post('/api/v1/employer-link/request')
        .set(as('acme'))
        .send({ companyCode: acme.companyCode })
        .expect(409);

      await request(server())
        .post('/api/v1/employer-link/work-email')
        .set(as('sam'))
        .send({ companyCode: acme.companyCode, workEmail: 'sam@acme.com' })
        .expect(200);
      await request(server())
        .post('/api/v1/employer-link/request')
        .set(as('sam'))
        .send({ companyCode: bolt.companyCode })
        .expect(409);
    });
  });

  describe('keeping companies apart', () => {
    it("never shows or changes another company's people", async () => {
      const acme = await createCompany('acme', 'Acme Logistics');
      await createCompany('bolt', 'Bolt Freight');
      await request(server())
        .post('/api/v1/employer-link/request')
        .set(as('maria'))
        .send({ companyCode: acme.companyCode })
        .expect(200);
      const mariaId = members.rows[0]!.id;

      const boltList = await request(server())
        .get('/api/v1/employer/members')
        .set(as('bolt'))
        .expect(200);
      expect(boltList.body.data).toEqual([]);

      // Bolt knows Maria's member ID (say it leaked): still cannot approve or remove her.
      await request(server())
        .post(`/api/v1/employer/members/${mariaId}/approve`)
        .set(as('bolt'))
        .expect(404);
      await request(server())
        .delete(`/api/v1/employer/members/${mariaId}`)
        .set(as('bolt'))
        .expect(404);
      expect(members.rows[0]).toMatchObject({ status: 'pending' });

      // A job seeker cannot use the employer routes at all.
      await request(server())
        .get('/api/v1/employer/members')
        .set(as('daniel'))
        .expect(403);
    });

    it('gives a second company with the same domain no work email check', async () => {
      await createCompany('acme', 'Acme Logistics');
      PEOPLE.bolt = { ...PEOPLE.bolt!, email: 'other@acme.com' };
      try {
        const copy = await createCompany('bolt', 'Fake Acme');
        expect(copy).toMatchObject({ emailDomain: null, domainStatus: 'claimed' });
      } finally {
        PEOPLE.bolt = { ...PEOPLE.bolt!, email: 'raj@boltfreight.com' };
      }
    });
  });

  describe('resumes employers can read', () => {
    /** Saves a resume for one of the test people and returns its ID. */
    async function saveResume(who: keyof typeof PEOPLE, title: string) {
      const user = PEOPLE[who]!;
      const row = await resumes.save({
        userId: user.id,
        data: {
          first: user.name,
          last: 'Example',
          email: user.email,
          phone: '(201) 555-0148',
          city: 'Newark',
          state: 'NJ',
          title,
        },
        category: 'Warehouse & Logistics',
        positionType: title,
        photoPath: `${user.id}/photo`,
      });
      return row.id;
    }

    /** Puts a person straight into a company, as approval would. */
    async function addMember(
      who: keyof typeof PEOPLE,
      employer: keyof typeof PEOPLE,
      status: 'active' | 'pending',
    ) {
      const company = employers.rows.find((e) => e.ownerUserId === PEOPLE[employer]!.id)!;
      const row = await members.save({
        employerId: company.id,
        userId: PEOPLE[who]!.id,
        status,
        method: 'employer_approval',
        name: PEOPLE[who]!.name,
        loginEmail: PEOPLE[who]!.email ?? '',
        workEmail: null,
        confirmedAt: status === 'active' ? new Date() : null,
      });
      return row.id;
    }

    it('needs an employer account with a company profile', async () => {
      await request(server())
        .get('/api/v1/employer/job-seekers')
        .set(as('daniel'))
        .expect(403);
      await request(server())
        .get('/api/v1/employer/job-seekers')
        .set(as('acme'))
        .expect(409);
    });

    it('shows an approved person their whole resume, photo included', async () => {
      await createCompany('acme', 'Acme Logistics');
      await saveResume('sam', 'Forklift Operator');
      const memberId = await addMember('sam', 'acme', 'active');
      photos.get.mockResolvedValue({
        contentType: 'image/jpeg',
        data: Buffer.from([0xff, 0xd8, 0xff]),
      });

      const response = await request(server())
        .get(`/api/v1/employer/members/${memberId}/resume`)
        .set(as('acme'))
        .expect(200);
      expect(response.body.data).toMatchObject({
        memberId,
        resume: { email: 'sam@acme.com', phone: '(201) 555-0148', city: 'Newark' },
        hasPhoto: true,
      });

      const photo = await request(server())
        .get(`/api/v1/employer/members/${memberId}/resume/photo`)
        .set(as('acme'))
        .expect(200);
      expect(photo.headers['cache-control']).toBe('private, no-store');
    });

    it('answers null when an approved person has not saved a resume', async () => {
      await createCompany('acme', 'Acme Logistics');
      const memberId = await addMember('sam', 'acme', 'active');
      const response = await request(server())
        .get(`/api/v1/employer/members/${memberId}/resume`)
        .set(as('acme'))
        .expect(200);
      expect(response.body.data).toMatchObject({ resume: null, hasPhoto: false });
    });

    it('never shows a pending request or another company’s person', async () => {
      await createCompany('acme', 'Acme Logistics');
      await createCompany('bolt', 'Bolt Freight');
      await saveResume('sam', 'Forklift Operator');
      await saveResume('maria', 'Picker');
      const sam = await addMember('sam', 'acme', 'active');
      const maria = await addMember('maria', 'acme', 'pending');

      for (const path of [`${sam}/resume`, `${sam}/resume/photo`]) {
        await request(server())
          .get(`/api/v1/employer/members/${path}`)
          .set(as('bolt'))
          .expect(404);
      }
      await request(server())
        .get(`/api/v1/employer/members/${maria}/resume`)
        .set(as('acme'))
        .expect(404);
      expect(photos.get).not.toHaveBeenCalled();
    });

    it('shows other job seekers without personal details', async () => {
      await createCompany('bolt', 'Bolt Freight');
      const id = await saveResume('daniel', 'Picker');

      const response = await request(server())
        .get(`/api/v1/employer/job-seekers/${id}`)
        .set(as('bolt'))
        .expect(200);
      const text = JSON.stringify(response.body.data);
      expect(response.body.data.resume).toMatchObject({ title: 'Picker', state: 'NJ' });
      for (const secret of [
        'daniel@gmail.com',
        '555-0148',
        'Newark',
        PEOPLE['daniel']!.id,
      ]) {
        expect(text).not.toContain(secret);
      }
    });

    it('never shows a company’s approved person as a job seeker', async () => {
      await createCompany('acme', 'Acme Logistics');
      await createCompany('bolt', 'Bolt Freight');
      const id = await saveResume('sam', 'Forklift Operator');
      await addMember('sam', 'acme', 'active');

      await request(server())
        .get(`/api/v1/employer/job-seekers/${id}`)
        .set(as('bolt'))
        .expect(404);
      await request(server())
        .get(`/api/v1/employer/job-seekers/${id}`)
        .set(as('acme'))
        .expect(404);
    });

    it('rejects a page size over the limit', async () => {
      await createCompany('acme', 'Acme Logistics');
      await request(server())
        .get('/api/v1/employer/job-seekers?limit=500')
        .set(as('acme'))
        .expect(422);
    });
  });

  describe('candidate requests', () => {
    async function saveResume(who: keyof typeof PEOPLE) {
      const user = PEOPLE[who]!;
      const row = await resumes.save({
        userId: user.id,
        data: {
          first: 'Daniel',
          last: 'Reyes',
          email: user.email,
          phone: '201-555-0148',
          title: 'Picker',
        },
        category: 'Warehouse & Logistics',
        positionType: 'Picker',
        photoPath: null,
      });
      return row.id;
    }

    it('lets an employer ask for a job seeker once, without getting their details', async () => {
      await createCompany('bolt', 'Bolt Freight');
      const id = await saveResume('daniel');

      const first = await request(server())
        .post(`/api/v1/employer/job-seekers/${id}/request`)
        .set(as('bolt'))
        .send({ note: 'Night shift picker, $19/h' })
        .expect(200);
      expect(first.body.data).toEqual({
        note: 'Night shift picker, $19/h',
        requestedAt: expect.any(String),
      });
      await request(server())
        .post(`/api/v1/employer/job-seekers/${id}/request`)
        .set(as('bolt'))
        .send({ note: 'again' })
        .expect(200);
      expect(requests.rows).toHaveLength(1);
      expect(requests.rows[0]).toMatchObject({
        status: 'new',
        requestedByEmail: 'raj@boltfreight.com',
        userId: PEOPLE['daniel']!.id,
      });

      const detail = await request(server())
        .get(`/api/v1/employer/job-seekers/${id}`)
        .set(as('bolt'))
        .expect(200);
      expect(detail.body.data.request).toMatchObject({
        note: 'Night shift picker, $19/h',
      });
      expect(JSON.stringify(detail.body.data)).not.toContain('daniel@gmail.com');
    });

    it('refuses job seekers, notes that are too long, and companies’ own people', async () => {
      await createCompany('acme', 'Acme Logistics');
      await createCompany('bolt', 'Bolt Freight');
      const id = await saveResume('sam');
      const company = employers.rows.find((e) => e.ownerUserId === PEOPLE['acme']!.id)!;
      await members.save({
        employerId: company.id,
        userId: PEOPLE['sam']!.id,
        status: 'active',
        method: 'work_email',
        name: 'Sam',
        loginEmail: 'sam@acme.com',
        workEmail: 'sam@acme.com',
        confirmedAt: new Date(),
      });

      await request(server())
        .post(`/api/v1/employer/job-seekers/${id}/request`)
        .set(as('daniel'))
        .send({})
        .expect(403);
      await request(server())
        .post(`/api/v1/employer/job-seekers/${id}/request`)
        .set(as('bolt'))
        .send({ note: 'x'.repeat(1001) })
        .expect(422);
      await request(server())
        .post(`/api/v1/employer/job-seekers/${id}/request`)
        .set(as('bolt'))
        .send({})
        .expect(404);
      expect(requests.rows).toHaveLength(0);
    });

    it('shows admins the real job seeker and the employer, and lets them set the status', async () => {
      await createCompany('bolt', 'Bolt Freight');
      const id = await saveResume('daniel');
      await request(server())
        .post(`/api/v1/employer/job-seekers/${id}/request`)
        .set(as('bolt'))
        .send({})
        .expect(200);

      await request(server())
        .get('/api/v1/admin/candidate-requests')
        .set(as('bolt'))
        .expect(403);
      const list = await request(server())
        .get('/api/v1/admin/candidate-requests?status=new')
        .set(as('admin'))
        .expect(200);
      expect(list.body.data.total).toBe(1);
      const item = list.body.data.items[0];
      expect(item).toMatchObject({
        status: 'new',
        requestedByEmail: 'raj@boltfreight.com',
        company: { name: 'Bolt Freight', website: 'https://example.com' },
        jobSeeker: { resumeId: id, name: 'Daniel Reyes', email: 'daniel@gmail.com' },
      });

      const updated = await request(server())
        .patch(`/api/v1/admin/candidate-requests/${item.id}`)
        .set(as('admin'))
        .send({ status: 'contacted' })
        .expect(200);
      expect(updated.body.data.status).toBe('contacted');
      await request(server())
        .patch(`/api/v1/admin/candidate-requests/${item.id}`)
        .set(as('admin'))
        .send({ status: 'hired' })
        .expect(422);
    });

    it('lists companies for admins with their number of approved workers', async () => {
      await createCompany('acme', 'Acme Logistics');
      await createCompany('bolt', 'Bolt Freight');
      const acme = employers.rows.find((e) => e.ownerUserId === PEOPLE['acme']!.id)!;
      await members.save({
        employerId: acme.id,
        userId: PEOPLE['sam']!.id,
        status: 'active',
        method: 'work_email',
        name: 'Sam',
        loginEmail: 'sam@acme.com',
        workEmail: 'sam@acme.com',
        confirmedAt: new Date(),
      });

      await request(server()).get('/api/v1/admin/companies').set(as('acme')).expect(403);
      const response = await request(server())
        .get('/api/v1/admin/companies')
        .set(as('admin'))
        .expect(200);
      expect(response.body.data).toEqual([
        { id: acme.id, name: 'Acme Logistics', people: 1 },
        { id: expect.any(String), name: 'Bolt Freight', people: 0 },
      ]);
    });
  });
});
