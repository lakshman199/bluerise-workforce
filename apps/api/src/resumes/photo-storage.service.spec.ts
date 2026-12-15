import { Logger, ServiceUnavailableException } from '@nestjs/common';

import { AppConfigService } from '../config/app-config.service';
import { buildConfiguration } from '../config/configuration';
import { validateEnvironment } from '../config/environment.schema';
import { PhotoStorageService, keyHeaders, photoType } from './photo-storage.service';

function makeService(secret?: string): PhotoStorageService {
  return new PhotoStorageService(
    new AppConfigService(
      buildConfiguration(
        validateEnvironment({
          DATABASE_URL: 'postgresql://bluerise:secret@localhost:5432/bluerise_dev',
          SUPABASE_URL: 'https://example-project.supabase.co',
          SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
          ...(secret ? { SUPABASE_SECRET_KEY: secret } : {}),
        }),
      ),
    ),
  );
}

describe('PhotoStorageService', () => {
  let fetchMock: jest.SpyInstance;

  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    fetchMock = jest.spyOn(globalThis, 'fetch');
  });

  afterEach(() => jest.restoreAllMocks());

  it('uploads to the private bucket, replacing any old photo', async () => {
    fetchMock.mockResolvedValue(new Response('{}', { status: 200 }));
    const data = Buffer.from([0xff, 0xd8, 0xff]);

    await makeService('sb_secret_test').put('user-1/photo', {
      contentType: 'image/jpeg',
      data,
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      'https://example-project.supabase.co/storage/v1/object/resume-photos/user-1/photo',
    );
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual({
      apikey: 'sb_secret_test',
      'Content-Type': 'image/jpeg',
      'x-upsert': 'true',
    });
  });

  it('treats a missing photo as none, not as an error', async () => {
    fetchMock.mockResolvedValue(new Response('{}', { status: 400 }));
    await expect(makeService('sb_secret_test').get('user-1/photo')).resolves.toBeNull();
    await expect(makeService('sb_secret_test').remove('user-1/photo')).resolves.toBe(
      undefined,
    );
  });

  it('answers 503 when Storage fails', async () => {
    fetchMock.mockResolvedValue(new Response('{}', { status: 500 }));
    await expect(
      makeService('sb_secret_test').put('user-1/photo', {
        contentType: 'image/png',
        data: Buffer.alloc(1),
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('is switched off, and answers 503, without the secret key', async () => {
    const service = makeService();
    expect(service.enabled).toBe(false);
    await expect(service.get('user-1/photo')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('keyHeaders', () => {
  it('sends a new-format key only as apikey, a legacy JWT key as both', () => {
    expect(keyHeaders('sb_secret_abc')).toEqual({ apikey: 'sb_secret_abc' });
    expect(keyHeaders('eyJhbGciOi.legacy.jwt')).toEqual({
      apikey: 'eyJhbGciOi.legacy.jwt',
      Authorization: 'Bearer eyJhbGciOi.legacy.jwt',
    });
  });
});

describe('photoType', () => {
  it('reads JPG and PNG from the first bytes and refuses anything else', () => {
    expect(photoType(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg');
    expect(
      photoType(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0])),
    ).toBe('image/png');
    expect(photoType(Buffer.from('GIF89a'))).toBeNull();
  });
});
