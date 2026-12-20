import {
  HttpStatus,
  type INestApplication,
  Logger,
  UnauthorizedException,
  ValidationPipe,
  VersioningType,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';

import { ResponseEnvelopeInterceptor } from '../common/interceptors/response-envelope.interceptor';
import { AdminGuard } from '../auth/admin.guard';
import { SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import { SupabaseAuthService } from '../auth/supabase-auth.service';
import { AdminResumesController } from './admin-resumes.controller';
import { AdminResumesService } from './admin-resumes.service';

const RESUME_ID = '33333333-3333-4333-8333-333333333333';
const ADMIN = { Authorization: 'Bearer admin-token' };
const JOB_SEEKER = { Authorization: 'Bearer job-seeker-token' };

describe('/api/v1/admin/resumes', () => {
  let app: INestApplication;
  const adminResumes = {
    list: jest.fn(),
    find: jest.fn(),
    findPhoto: jest.fn(),
  };

  beforeAll(async () => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const moduleRef = await Test.createTestingModule({
      controllers: [AdminResumesController],
      providers: [
        SupabaseAuthGuard,
        AdminGuard,
        { provide: AdminResumesService, useValue: adminResumes },
        {
          provide: SupabaseAuthService,
          useValue: {
            verify: async (token: string) => {
              if (token === 'admin-token')
                return { id: 'admin-1', email: null, role: 'admin' };
              if (token === 'job-seeker-token')
                return { id: 'user-1', email: null, role: null };
              throw new UnauthorizedException();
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
        transformOptions: { enableImplicitConversion: false },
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
    adminResumes.list.mockReset().mockResolvedValue({ items: [], total: 0 });
    adminResumes.find.mockReset();
    adminResumes.findPhoto.mockReset();
  });

  it('refuses people who are not logged in', async () => {
    await request(app.getHttpServer()).get('/api/v1/admin/resumes').expect(401);
    expect(adminResumes.list).not.toHaveBeenCalled();
  });

  it('refuses logged-in job seekers', async () => {
    const server = app.getHttpServer();
    await request(server).get('/api/v1/admin/resumes').set(JOB_SEEKER).expect(403);
    await request(server)
      .get(`/api/v1/admin/resumes/${RESUME_ID}`)
      .set(JOB_SEEKER)
      .expect(403);
    await request(server)
      .get(`/api/v1/admin/resumes/${RESUME_ID}/photo`)
      .set(JOB_SEEKER)
      .expect(403);
    expect(adminResumes.list).not.toHaveBeenCalled();
    expect(adminResumes.find).not.toHaveBeenCalled();
    expect(adminResumes.findPhoto).not.toHaveBeenCalled();
  });

  it('lists resumes for admins, passing the search on', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/admin/resumes?q=maria&category=Warehouse&limit=10&offset=20')
      .set(ADMIN)
      .expect(200);

    expect(response.body).toEqual({ data: { items: [], total: 0 } });
    expect(adminResumes.list).toHaveBeenCalledWith(
      expect.objectContaining({
        q: 'maria',
        category: 'Warehouse',
        limit: 10,
        offset: 20,
      }),
    );
  });

  it('passes the company filter on and rejects unknown values', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/admin/resumes?company=none')
      .set(ADMIN)
      .expect(200);
    expect(adminResumes.list).toHaveBeenCalledWith(
      expect.objectContaining({ company: 'none' }),
    );
    await request(app.getHttpServer())
      .get(`/api/v1/admin/resumes?company=${RESUME_ID}`)
      .set(ADMIN)
      .expect(200);
    await request(app.getHttpServer())
      .get('/api/v1/admin/resumes?company=acme')
      .set(ADMIN)
      .expect(422);
  });

  it('rejects a page size over the limit', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/admin/resumes?limit=500')
      .set(ADMIN)
      .expect(422);
  });

  it('opens one resume and records which admins looked', async () => {
    adminResumes.find.mockResolvedValue({
      id: RESUME_ID,
      resume: { first: 'Maria' },
      updatedAt: 'x',
      hasPhoto: false,
    });

    await request(app.getHttpServer())
      .get(`/api/v1/admin/resumes/${RESUME_ID}`)
      .set(ADMIN)
      .expect(200);
    expect(adminResumes.find).toHaveBeenCalledWith(RESUME_ID, 'admin-1');
  });

  it('refuses an ID that is not a UUID', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/admin/resumes/not-an-id')
      .set(ADMIN)
      .expect(400);
    expect(adminResumes.find).not.toHaveBeenCalled();
  });

  it('sends a resume photo to an admin', async () => {
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);
    adminResumes.findPhoto.mockResolvedValue({ contentType: 'image/jpeg', data: jpeg });

    const response = await request(app.getHttpServer())
      .get(`/api/v1/admin/resumes/${RESUME_ID}/photo`)
      .set(ADMIN)
      .expect(200);
    expect(response.headers['content-type']).toBe('image/jpeg');
    expect(response.headers['cache-control']).toBe('private, no-store');
  });
});
