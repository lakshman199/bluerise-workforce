import { Logger } from '@nestjs/common';

import type { AppConfigService } from '../config/app-config.service';
import { EmailService } from './email.service';

const MESSAGE = {
  to: 'daniel@acme.com',
  subject: 'Hi',
  text: 'Hello',
  html: '<p>Hello</p>',
};

function makeService(resendApiKey: string | null = 're_test_key') {
  return new EmailService({
    email: { resendApiKey, from: 'BlueRise <no-reply@example.com>' },
  } as unknown as AppConfigService);
}

function answer(status: number): Response {
  return new Response('{}', { status, headers: { 'Content-Type': 'application/json' } });
}

describe('EmailService', () => {
  let fetchMock: jest.SpyInstance;

  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    fetchMock = jest.spyOn(globalThis, 'fetch');
  });

  afterEach(() => jest.restoreAllMocks());

  it('is off without a key, and sends nothing', async () => {
    const service = makeService(null);
    expect(service.enabled).toBe(false);
    await expect(service.send(MESSAGE)).rejects.toMatchObject({ status: 503 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends through Resend with the key in the Authorization header', async () => {
    fetchMock.mockResolvedValue(answer(200));
    await makeService().send(MESSAGE);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.resend.com/emails');
    expect(init.headers).toMatchObject({ Authorization: 'Bearer re_test_key' });
    expect(JSON.parse(init.body as string)).toEqual({
      from: 'BlueRise <no-reply@example.com>',
      to: ['daniel@acme.com'],
      subject: 'Hi',
      text: 'Hello',
      html: '<p>Hello</p>',
    });
  });

  it('explains a wrong key, the daily limit and other failures', async () => {
    fetchMock.mockResolvedValueOnce(answer(401));
    await expect(makeService().send(MESSAGE)).rejects.toMatchObject({ status: 503 });
    fetchMock.mockResolvedValueOnce(answer(429));
    await expect(makeService().send(MESSAGE)).rejects.toMatchObject({ status: 503 });
    fetchMock.mockResolvedValueOnce(answer(500));
    await expect(makeService().send(MESSAGE)).rejects.toMatchObject({ status: 502 });
    fetchMock.mockRejectedValueOnce(new TypeError('fetch failed'));
    await expect(makeService().send(MESSAGE)).rejects.toMatchObject({ status: 502 });
  });
});
