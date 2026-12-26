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
import { SAVED_RESUME_MAX_BYTES } from '@bluerise/shared-types';
import request from 'supertest';

import { FakeRepository } from '../../test/fake-repository';
import { EmployerUploadRow } from '../employers/employer-upload.entity';
import { EmployerRow } from '../employers/employer.entity';
import { ResponseEnvelopeInterceptor } from '../common/interceptors/response-envelope.interceptor';
import { SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import { SupabaseAuthService } from '../auth/supabase-auth.service';
import { PhotoStorageService } from './photo-storage.service';
import { ResumesController } from './resumes.controller';
import { ResumesService } from './resumes.service';
import { SavedResumeRow } from './saved-resume.entity';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const AUTH = { Authorization: 'Bearer good-token' };
/** The same person once Supabase has confirmed their email. */
const VERIFIED = { Authorization: 'Bearer verified-token' };
const RESUME = {
  first: 'Daniel',
  last: 'Reyes',
  category: 'Warehouse & Logistics',
  positionType: 'Forklift Operator',
  skills: [{ name: 'Forklift', level: 'Advanced' }],
};

describe('/api/v1/resumes/me', () => {
  let app: INestApplication;
  const repo = {
    findOne: jest.fn(),
    upsert: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };
  const uploads = new FakeRepository<EmployerUploadRow>();
  const employers = new FakeRepository<EmployerRow>();
  const storage = {
    pathFor: (userId: string) => `${userId}/photo`,
    put: jest.fn(),
    get: jest.fn(),
    remove: jest.fn(),
  };

  beforeAll(async () => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    const moduleRef = await Test.createTestingModule({
      controllers: [ResumesController],
      providers: [
        ResumesService,
        SupabaseAuthGuard,
        {
          provide: SupabaseAuthService,
          useValue: {
            verify: async (token: string) => {
              const user = { id: USER_ID, email: 'Daniel@Example.com' };
              if (token === 'verified-token') return { ...user, emailConfirmed: true };
              if (token !== 'good-token') throw new UnauthorizedException();
              return user;
            },
          },
        },
        { provide: getRepositoryToken(SavedResumeRow), useValue: repo },
        { provide: PhotoStorageService, useValue: storage },
        { provide: getRepositoryToken(EmployerUploadRow), useValue: uploads },
        { provide: getRepositoryToken(EmployerRow), useValue: employers },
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
    repo.findOne.mockReset();
    repo.upsert.mockReset().mockResolvedValue(undefined);
    repo.update.mockReset().mockResolvedValue(undefined);
    repo.delete.mockReset().mockResolvedValue(undefined);
    storage.put.mockReset().mockResolvedValue(undefined);
    storage.get.mockReset();
    storage.remove.mockReset().mockResolvedValue(undefined);
    uploads.rows = [];
    employers.rows = [];
  });

  describe('resumes an employer uploaded', () => {
    const OLD = new Date('2026-12-01T10:00:00.000Z');
    const NEW = new Date('2026-12-20T10:00:00.000Z');

    beforeEach(async () => {
      employers.rows = [
        { id: 'e1', companyName: 'Acme Logistics' } as EmployerRow,
        { id: 'e2', companyName: 'Bolt Freight' } as EmployerRow,
      ];
      uploads.rows = [
        upload('u1', 'e1', 'daniel@example.com', OLD, 'old text'),
        upload('u2', 'e2', 'daniel@example.com', NEW, 'new text'),
        upload('u3', 'e1', 'someone@example.com', NEW, 'other'),
      ];
    });

    function upload(
      id: string,
      employerId: string,
      email: string,
      at: Date,
      text: string,
    ) {
      return {
        id,
        employerId,
        email,
        resumeText: text,
        parsed: { firstName: 'Daniel' },
        updatedAt: at,
        userId: null,
      } as unknown as EmployerUploadRow;
    }

    it('gives the newest one with my verified email and links all of them to me', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/resumes/me/from-employer')
        .set(VERIFIED)
        .expect(200);

      expect(response.body.data).toEqual({
        company: 'Bolt Freight',
        uploadedAt: NEW.toISOString(),
        text: 'new text',
        parsed: { firstName: 'Daniel' },
      });
      expect(uploads.rows.map((u) => u.userId)).toEqual([USER_ID, USER_ID, null]);
      // Linking keeps the upload date the employer sees.
      expect(uploads.rows[0]!.updatedAt).toEqual(OLD);
    });

    it('gives nothing and links nothing while my email is not verified', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/resumes/me/from-employer')
        .set(AUTH)
        .expect(200);

      expect(response.body).toEqual({ data: null });
      expect(uploads.rows.every((u) => u.userId === null)).toBe(true);
    });

    it('links my uploads when I save, and never takes over one linked to someone else', async () => {
      uploads.rows[0]!.userId = '22222222-2222-4222-8222-222222222222';
      repo.findOne.mockResolvedValue(null);

      await request(app.getHttpServer())
        .put('/api/v1/resumes/me')
        .set(VERIFIED)
        .send({ resume: RESUME })
        .expect(200);

      expect(uploads.rows.map((u) => u.userId)).toEqual([
        '22222222-2222-4222-8222-222222222222',
        USER_ID,
        null,
      ]);
    });
  });

  it('refuses every route without a login', async () => {
    const server = app.getHttpServer();
    await request(server).get('/api/v1/resumes/me').expect(401);
    await request(server).put('/api/v1/resumes/me').send({ resume: RESUME }).expect(401);
    await request(server).delete('/api/v1/resumes/me').expect(401);
    await request(server)
      .get('/api/v1/resumes/me')
      .set({ Authorization: 'Bearer expired' })
      .expect(401);
    expect(repo.findOne).not.toHaveBeenCalled();
    expect(repo.upsert).not.toHaveBeenCalled();
    expect(repo.delete).not.toHaveBeenCalled();
  });

  it('answers null when nothing has been saved', async () => {
    repo.findOne.mockResolvedValue(null);

    const response = await request(app.getHttpServer())
      .get('/api/v1/resumes/me')
      .set(AUTH)
      .expect(200);

    expect(response.body).toEqual({ data: null });
    expect(repo.findOne).toHaveBeenCalledWith({ where: { userId: USER_ID } });
  });

  it('loads the saved resume of the logged-in person', async () => {
    const updatedAt = new Date('2026-12-15T18:30:00.000Z');
    repo.findOne.mockResolvedValue({ userId: USER_ID, data: RESUME, updatedAt });

    const response = await request(app.getHttpServer())
      .get('/api/v1/resumes/me')
      .set(AUTH)
      .expect(200);

    expect(response.body).toEqual({
      data: { resume: RESUME, updatedAt: updatedAt.toISOString(), hasPhoto: false },
    });
  });

  it('saves under the logged-in person and copies out the job type', async () => {
    const response = await request(app.getHttpServer())
      .put('/api/v1/resumes/me')
      .set(AUTH)
      .send({ resume: RESUME })
      .expect(200);

    expect(response.body.data.resume).toEqual(RESUME);
    expect(repo.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: USER_ID,
        data: RESUME,
        category: 'Warehouse & Logistics',
        positionType: 'Forklift Operator',
      }),
      { conflictPaths: ['userId'] },
    );
  });

  it('never lets the body choose whose resume is saved', async () => {
    await request(app.getHttpServer())
      .put('/api/v1/resumes/me')
      .set(AUTH)
      .send({ resume: RESUME, userId: '22222222-2222-4222-8222-222222222222' })
      .expect(422);
    expect(repo.upsert).not.toHaveBeenCalled();
  });

  it('rejects a resume that is not an object', async () => {
    await request(app.getHttpServer())
      .put('/api/v1/resumes/me')
      .set(AUTH)
      .send({ resume: 'just text' })
      .expect(422);
    expect(repo.upsert).not.toHaveBeenCalled();
  });

  it('rejects a resume over the size limit', async () => {
    await request(app.getHttpServer())
      .put('/api/v1/resumes/me')
      .set(AUTH)
      .send({ resume: { summary: 'x'.repeat(SAVED_RESUME_MAX_BYTES) } })
      .expect(413);
    expect(repo.upsert).not.toHaveBeenCalled();
  });

  it('deletes only the logged-in person’s resume', async () => {
    repo.findOne.mockResolvedValue({ userId: USER_ID, photoPath: null });
    await request(app.getHttpServer()).delete('/api/v1/resumes/me').set(AUTH).expect(204);
    expect(repo.delete).toHaveBeenCalledWith({ userId: USER_ID });
    expect(storage.remove).not.toHaveBeenCalled();
  });

  it('deletes the photo together with the resume', async () => {
    repo.findOne.mockResolvedValue({ userId: USER_ID, photoPath: `${USER_ID}/photo` });
    await request(app.getHttpServer()).delete('/api/v1/resumes/me').set(AUTH).expect(204);
    expect(storage.remove).toHaveBeenCalledWith(`${USER_ID}/photo`);
    expect(repo.delete).toHaveBeenCalledWith({ userId: USER_ID });
  });

  describe('photo', () => {
    const jpeg = Buffer.concat([
      Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
      Buffer.alloc(100),
    ]);
    const upload = (photo: Buffer) =>
      request(app.getHttpServer())
        .put('/api/v1/resumes/me/photo')
        .set(AUTH)
        .attach('photo', photo, { filename: 'me.jpg', contentType: 'image/jpeg' });

    it('stores a JPG for the logged-in person', async () => {
      repo.findOne.mockResolvedValue({ userId: USER_ID, photoPath: null });

      await upload(jpeg).expect(204);

      expect(storage.put).toHaveBeenCalledWith(`${USER_ID}/photo`, {
        contentType: 'image/jpeg',
        data: jpeg,
      });
      expect(repo.update).toHaveBeenCalledWith(
        { userId: USER_ID },
        { photoPath: `${USER_ID}/photo` },
      );
    });

    it('refuses a file that only claims to be an image', async () => {
      repo.findOne.mockResolvedValue({ userId: USER_ID, photoPath: null });
      await upload(Buffer.from('not really a picture')).expect(400);
      expect(storage.put).not.toHaveBeenCalled();
    });

    it('asks for the resume to be saved first', async () => {
      repo.findOne.mockResolvedValue(null);
      await upload(jpeg).expect(409);
      expect(storage.put).not.toHaveBeenCalled();
    });

    it('refuses without a login', async () => {
      await request(app.getHttpServer())
        .put('/api/v1/resumes/me/photo')
        .attach('photo', jpeg, { filename: 'me.jpg', contentType: 'image/jpeg' })
        .expect(401);
      await request(app.getHttpServer()).get('/api/v1/resumes/me/photo').expect(401);
      expect(storage.put).not.toHaveBeenCalled();
      expect(storage.get).not.toHaveBeenCalled();
    });

    it('sends back the saved photo itself', async () => {
      repo.findOne.mockResolvedValue({ userId: USER_ID, photoPath: `${USER_ID}/photo` });
      storage.get.mockResolvedValue({ contentType: 'image/jpeg', data: jpeg });

      const response = await request(app.getHttpServer())
        .get('/api/v1/resumes/me/photo')
        .set(AUTH)
        .expect(200);

      expect(response.headers['content-type']).toBe('image/jpeg');
      expect(response.headers['cache-control']).toBe('private, no-store');
      expect(Buffer.compare(response.body as Buffer, jpeg)).toBe(0);
    });

    it('answers 404 when no photo is saved', async () => {
      repo.findOne.mockResolvedValue({ userId: USER_ID, photoPath: null });
      await request(app.getHttpServer())
        .get('/api/v1/resumes/me/photo')
        .set(AUTH)
        .expect(404);
    });

    it('deletes the saved photo', async () => {
      repo.findOne.mockResolvedValue({ userId: USER_ID, photoPath: `${USER_ID}/photo` });
      await request(app.getHttpServer())
        .delete('/api/v1/resumes/me/photo')
        .set(AUTH)
        .expect(204);
      expect(storage.remove).toHaveBeenCalledWith(`${USER_ID}/photo`);
      expect(repo.update).toHaveBeenCalledWith({ userId: USER_ID }, { photoPath: null });
    });
  });
});
