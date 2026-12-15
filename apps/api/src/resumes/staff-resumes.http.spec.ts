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
import { StaffGuard } from '../auth/staff.guard';
import { SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import { SupabaseAuthService } from '../auth/supabase-auth.service';
import { StaffResumesController } from './staff-resumes.controller';
import { StaffResumesService } from './staff-resumes.service';

const RESUME_ID = '33333333-3333-4333-8333-333333333333';
const STAFF = { Authorization: 'Bearer staff-token' };
const JOB_SEEKER = { Authorization: 'Bearer job-seeker-token' };

describe('/api/v1/staff/resumes', () => {
  let app: INestApplication;
  const staffResumes = {
    list: jest.fn(),
    find: jest.fn(),
    findPhoto: jest.fn(),
  };

  beforeAll(async () => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const moduleRef = await Test.createTestingModule({
      controllers: [StaffResumesController],
      providers: [
        SupabaseAuthGuard,
        StaffGuard,
        { provide: StaffResumesService, useValue: staffResumes },
        {
          provide: SupabaseAuthService,
          useValue: {
            verify: async (token: string) => {
              if (token === 'staff-token')
                return { id: 'staff-1', email: null, role: 'staff' };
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
    staffResumes.list.mockReset().mockResolvedValue({ items: [], total: 0 });
    staffResumes.find.mockReset();
    staffResumes.findPhoto.mockReset();
  });

  it('refuses people who are not logged in', async () => {
    await request(app.getHttpServer()).get('/api/v1/staff/resumes').expect(401);
    expect(staffResumes.list).not.toHaveBeenCalled();
  });

  it('refuses logged-in job seekers', async () => {
    const server = app.getHttpServer();
    await request(server).get('/api/v1/staff/resumes').set(JOB_SEEKER).expect(403);
    await request(server)
      .get(`/api/v1/staff/resumes/${RESUME_ID}`)
      .set(JOB_SEEKER)
      .expect(403);
    await request(server)
      .get(`/api/v1/staff/resumes/${RESUME_ID}/photo`)
      .set(JOB_SEEKER)
      .expect(403);
    expect(staffResumes.list).not.toHaveBeenCalled();
    expect(staffResumes.find).not.toHaveBeenCalled();
    expect(staffResumes.findPhoto).not.toHaveBeenCalled();
  });

  it('lists resumes for staff, passing the search on', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/staff/resumes?q=maria&category=Warehouse&limit=10&offset=20')
      .set(STAFF)
      .expect(200);

    expect(response.body).toEqual({ data: { items: [], total: 0 } });
    expect(staffResumes.list).toHaveBeenCalledWith(
      expect.objectContaining({
        q: 'maria',
        category: 'Warehouse',
        limit: 10,
        offset: 20,
      }),
    );
  });

  it('rejects a page size over the limit', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/staff/resumes?limit=500')
      .set(STAFF)
      .expect(422);
  });

  it('opens one resume and records which staff member looked', async () => {
    staffResumes.find.mockResolvedValue({
      id: RESUME_ID,
      resume: { first: 'Maria' },
      updatedAt: 'x',
      hasPhoto: false,
    });

    await request(app.getHttpServer())
      .get(`/api/v1/staff/resumes/${RESUME_ID}`)
      .set(STAFF)
      .expect(200);
    expect(staffResumes.find).toHaveBeenCalledWith(RESUME_ID, 'staff-1');
  });

  it('refuses an ID that is not a UUID', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/staff/resumes/not-an-id')
      .set(STAFF)
      .expect(400);
    expect(staffResumes.find).not.toHaveBeenCalled();
  });

  it('sends a resume photo to staff', async () => {
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);
    staffResumes.findPhoto.mockResolvedValue({ contentType: 'image/jpeg', data: jpeg });

    const response = await request(app.getHttpServer())
      .get(`/api/v1/staff/resumes/${RESUME_ID}/photo`)
      .set(STAFF)
      .expect(200);
    expect(response.headers['content-type']).toBe('image/jpeg');
    expect(response.headers['cache-control']).toBe('private, no-store');
  });
});
