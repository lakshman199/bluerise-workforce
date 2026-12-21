import {
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';

import { AppConfigService } from '../config/app-config.service';
import { buildConfiguration } from '../config/configuration';
import { validateEnvironment } from '../config/environment.schema';
import { SupabaseAuthService } from './supabase-auth.service';

const SUPABASE = {
  SUPABASE_URL: 'https://example-project.supabase.co/',
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
};

function makeService(env: Record<string, string> = SUPABASE): SupabaseAuthService {
  return new SupabaseAuthService(
    new AppConfigService(
      buildConfiguration(
        validateEnvironment({
          DATABASE_URL: 'postgresql://bluerise:secret@localhost:5432/bluerise_dev',
          ...env,
        }),
      ),
    ),
  );
}

function answer(status: number, body: unknown = {}): Response {
  return new Response(JSON.stringify(body), { status });
}

describe('SupabaseAuthService', () => {
  let fetchMock: jest.SpyInstance;

  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    fetchMock = jest.spyOn(globalThis, 'fetch');
  });

  afterEach(() => jest.restoreAllMocks());

  it('asks Supabase who owns the token and returns that person', async () => {
    fetchMock.mockResolvedValue(answer(200, { id: 'user-1', email: 'a@example.com' }));

    await expect(makeService().verify('token-1')).resolves.toEqual({
      id: 'user-1',
      email: 'a@example.com',
      role: null,
      accountType: 'job_seeker',
      name: '',
      companyName: '',
      emailConfirmed: false,
    });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://example-project.supabase.co/auth/v1/user');
    expect(init.headers).toEqual({
      apikey: 'sb_publishable_test',
      Authorization: 'Bearer token-1',
    });
  });

  it('reads the admin role from app_metadata, never from user_metadata', async () => {
    fetchMock.mockResolvedValueOnce(
      answer(200, { id: 'user-1', app_metadata: { role: 'admin' } }),
    );
    fetchMock.mockResolvedValueOnce(
      answer(200, { id: 'user-2', user_metadata: { role: 'admin' } }),
    );
    const service = makeService();

    expect((await service.verify('token-1')).role).toBe('admin');
    expect((await service.verify('token-2')).role).toBeNull();
  });

  it('reads the account type, name, company name and email confirmation', async () => {
    fetchMock.mockResolvedValue(
      answer(200, {
        id: 'user-1',
        email: 'jane@acme.com',
        email_confirmed_at: '2026-12-01T10:00:00Z',
        user_metadata: {
          account_type: 'employer',
          first_name: 'Jane',
          last_name: 'Doe',
          company_name: 'Acme Logistics',
        },
      }),
    );

    await expect(makeService().verify('token-1')).resolves.toMatchObject({
      accountType: 'employer',
      name: 'Jane Doe',
      companyName: 'Acme Logistics',
      emailConfirmed: true,
    });
  });

  it('asks only once for the same token within a minute', async () => {
    fetchMock.mockResolvedValue(answer(200, { id: 'user-1' }));
    const service = makeService();

    await service.verify('token-1');
    await service.verify('token-1');

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('answers 401 for a token Supabase rejects', async () => {
    fetchMock.mockResolvedValue(answer(401));

    await expect(makeService().verify('old')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('answers 503, not "session expired", when our project key is wrong', async () => {
    const error = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    fetchMock.mockResolvedValue(answer(401, { message: 'Invalid API key' }));

    await expect(makeService().verify('token-1')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining('SUPABASE_PUBLISHABLE_KEY'),
    );
  });

  it('answers 503 when Supabase cannot be reached', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));

    await expect(makeService().verify('token-1')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('is switched off, and answers 503, without the Supabase settings', async () => {
    const service = makeService({});

    expect(service.enabled).toBe(false);
    await expect(service.verify('token-1')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
