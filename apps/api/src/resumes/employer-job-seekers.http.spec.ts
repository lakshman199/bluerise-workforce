import {
  HttpStatus,
  type INestApplication,
  UnauthorizedException,
  ValidationPipe,
  VersioningType,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';

import { SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import { type AuthUser, SupabaseAuthService } from '../auth/supabase-auth.service';
import { ResponseEnvelopeInterceptor } from '../common/interceptors/response-envelope.interceptor';
import { EmployerGuard } from '../employers/employer.guard';
import { AdminResumesService } from './admin-resumes.service';
import { EmployerJobSeekersController } from './employer-job-seekers.controller';

const ID = '11111111-1111-4111-8111-111111111111';
const EMPLOYER_ID = 'b0000000-0000-4000-8000-000000000002';

function person(id: string, accountType: AuthUser['accountType']): AuthUser {
  return {
    id,
    email: null,
    role: null,
    accountType,
    name: '',
    companyName: '',
    emailConfirmed: true,
  };
}
const PEOPLE: Record<string, AuthUser> = {
  employer: person(EMPLOYER_ID, 'employer'),
  seeker: person('c0000000-0000-4000-8000-000000000003', 'job_seeker'),
};

describe('/api/v1/employer/job-seekers', () => {
  let app: INestApplication;
  const resumes = { list: jest.fn(), find: jest.fn(), findPhoto: jest.fn() };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [EmployerJobSeekersController],
      providers: [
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
        { provide: AdminResumesService, useValue: resumes },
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

  afterAll(() => app.close());

  beforeEach(() => {
    resumes.list.mockReset().mockResolvedValue({ items: [], total: 0 });
    resumes.find.mockReset().mockResolvedValue({
      id: ID,
      resume: { first: 'Maria' },
      updatedAt: '2026-12-20T10:00:00.000Z',
      hasPhoto: false,
    });
    resumes.findPhoto
      .mockReset()
      .mockResolvedValue({ contentType: 'image/jpeg', data: Buffer.from('jpg') });
  });

  it('is only for employers', async () => {
    const server = app.getHttpServer();
    await request(server).get('/api/v1/employer/job-seekers').expect(401);
    await request(server)
      .get('/api/v1/employer/job-seekers')
      .set({ Authorization: 'Bearer seeker' })
      .expect(403);
    expect(resumes.list).not.toHaveBeenCalled();
  });

  it('lists, searches and opens saved resumes, logging the employer as viewer', async () => {
    const server = app.getHttpServer();
    const auth = { Authorization: 'Bearer employer' };
    await request(server)
      .get('/api/v1/employer/job-seekers?q=forklift&category=Warehouse%20%26%20Logistics')
      .set(auth)
      .expect(200);
    expect(resumes.list).toHaveBeenCalledWith(
      expect.objectContaining({ q: 'forklift', category: 'Warehouse & Logistics' }),
    );

    const detail = await request(server)
      .get(`/api/v1/employer/job-seekers/${ID}`)
      .set(auth)
      .expect(200);
    expect(detail.body.data.resume).toEqual({ first: 'Maria' });
    expect(resumes.find).toHaveBeenCalledWith(ID, `Employer ${EMPLOYER_ID}`);

    const photo = await request(server)
      .get(`/api/v1/employer/job-seekers/${ID}/photo`)
      .set(auth)
      .expect(200);
    expect(photo.headers['content-type']).toContain('image/jpeg');
  });
});
