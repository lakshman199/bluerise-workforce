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

import { ResponseEnvelopeInterceptor } from '../common/interceptors/response-envelope.interceptor';
import { SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import { SupabaseAuthService } from '../auth/supabase-auth.service';
import { ResumesController } from './resumes.controller';
import { ResumesService } from './resumes.service';
import { SavedResumeRow } from './saved-resume.entity';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const AUTH = { Authorization: 'Bearer good-token' };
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
    delete: jest.fn(),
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
              if (token !== 'good-token') throw new UnauthorizedException();
              return { id: USER_ID, email: 'daniel@example.com' };
            },
          },
        },
        { provide: getRepositoryToken(SavedResumeRow), useValue: repo },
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
    repo.delete.mockReset().mockResolvedValue(undefined);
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
      data: { resume: RESUME, updatedAt: updatedAt.toISOString() },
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
    await request(app.getHttpServer()).delete('/api/v1/resumes/me').set(AUTH).expect(204);
    expect(repo.delete).toHaveBeenCalledWith({ userId: USER_ID });
  });
});
