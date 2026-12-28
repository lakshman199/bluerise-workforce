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
    countryCounts: jest.fn(),
    stateCounts: jest.fn(),
    cityCounts: jest.fn(),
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

  it('filters by state and rejects an unknown state', async () => {
    const server = app.getHttpServer();
    await request(server).get('/api/v1/admin/resumes?state=nj').set(ADMIN).expect(200);
    expect(adminResumes.list).toHaveBeenCalledWith(
      expect.objectContaining({ state: 'NJ' }),
    );
    await request(server).get('/api/v1/admin/resumes?state=NONE').set(ADMIN).expect(200);
    await request(server).get('/api/v1/admin/resumes?state=ZZ').set(ADMIN).expect(422);
    // Outside the US is now a country, not a state.
    await request(server)
      .get('/api/v1/admin/resumes?state=OUTSIDE_US')
      .set(ADMIN)
      .expect(422);
  });

  it('filters by country and city and rejects an unknown country', async () => {
    const server = app.getHttpServer();
    await request(server)
      .get('/api/v1/admin/resumes?country=in&city=%20Pune%20')
      .set(ADMIN)
      .expect(200);
    expect(adminResumes.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ country: 'IN', city: 'Pune' }),
    );
    await request(server)
      .get('/api/v1/admin/resumes?country=NONE')
      .set(ADMIN)
      .expect(200);
    await request(server).get('/api/v1/admin/resumes?country=ZZ').set(ADMIN).expect(422);
  });

  it('returns the number of resumes per country, for admins only', async () => {
    const counts = { countries: [{ country: 'US', count: 5 }], noCountry: 1, total: 6 };
    adminResumes.countryCounts.mockResolvedValue(counts);
    const server = app.getHttpServer();

    await request(server).get('/api/v1/admin/resumes/countries').expect(401);
    await request(server)
      .get('/api/v1/admin/resumes/countries')
      .set(JOB_SEEKER)
      .expect(403);
    const response = await request(server)
      .get('/api/v1/admin/resumes/countries?category=Retail')
      .set(ADMIN)
      .expect(200);
    expect(response.body).toEqual({ data: counts });
    expect(adminResumes.countryCounts).toHaveBeenLastCalledWith('Retail');
  });

  it("returns one country's resumes per city; the country is required", async () => {
    const counts = { cities: [{ city: 'Pune', count: 2 }], noCity: 0, total: 2 };
    adminResumes.cityCounts.mockResolvedValue(counts);
    const server = app.getHttpServer();

    await request(server).get('/api/v1/admin/resumes/cities?country=IN').expect(401);
    await request(server)
      .get('/api/v1/admin/resumes/cities?country=IN')
      .set(JOB_SEEKER)
      .expect(403);
    await request(server).get('/api/v1/admin/resumes/cities').set(ADMIN).expect(422);
    await request(server)
      .get('/api/v1/admin/resumes/cities?country=NONE')
      .set(ADMIN)
      .expect(422);
    const response = await request(server)
      .get('/api/v1/admin/resumes/cities?country=in&category=Retail')
      .set(ADMIN)
      .expect(200);
    expect(response.body).toEqual({ data: counts });
    expect(adminResumes.cityCounts).toHaveBeenLastCalledWith('IN', 'Retail');
  });

  it('returns the number of resumes per state, for admins only', async () => {
    const counts = {
      states: [{ state: 'NJ', count: 5 }],
      noState: 2,
      total: 7,
    };
    adminResumes.stateCounts.mockResolvedValue(counts);
    const server = app.getHttpServer();

    await request(server).get('/api/v1/admin/resumes/states').expect(401);
    await request(server).get('/api/v1/admin/resumes/states').set(JOB_SEEKER).expect(403);
    const response = await request(server)
      .get('/api/v1/admin/resumes/states')
      .set(ADMIN)
      .expect(200);
    expect(response.body).toEqual({ data: counts });
    expect(adminResumes.stateCounts).toHaveBeenLastCalledWith(undefined);

    await request(server)
      .get('/api/v1/admin/resumes/states?category=Warehouse%20%26%20Logistics')
      .set(ADMIN)
      .expect(200);
    expect(adminResumes.stateCounts).toHaveBeenLastCalledWith('Warehouse & Logistics');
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
    expect(adminResumes.find).toHaveBeenCalledWith(RESUME_ID, 'Admin admin-1');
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
