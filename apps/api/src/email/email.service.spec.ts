import { Logger } from '@nestjs/common';

import type { AppConfigService } from '../config/app-config.service';
import { EmailService, type OutgoingEmail } from './email.service';

const EMAIL: OutgoingEmail = {
  to: 'maria@example.com',
  subject: 'Hello',
  html: '<p>Hi</p>',
  text: 'Hi',
  idempotencyKey: 'key-1',
};

function service(resendApiKey: string | null, from: string | null) {
  return new EmailService({ email: { resendApiKey, from } } as AppConfigService);
}

describe('EmailService', () => {
  const fetchMock = jest.fn();

  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  afterEach(() => jest.restoreAllMocks());

  it('is off without both the key and the sender, and sends nothing', async () => {
    for (const off of [service(null, 'BlueRise <a@b.com>'), service('re_key', null)]) {
      expect(off.enabled).toBe(false);
      expect(await off.send(EMAIL)).toBe(false);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('posts the email to Resend with the key and an idempotency key', async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 200 });
    const email = service('re_key', 'BlueRise <hello@example.com>');

    expect(await email.send(EMAIL)).toBe(true);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.resend.com/emails');
    expect(init.headers).toMatchObject({
      Authorization: 'Bearer re_key',
      'Idempotency-Key': 'key-1',
    });
    expect(JSON.parse(init.body as string)).toEqual({
      from: 'BlueRise <hello@example.com>',
      to: ['maria@example.com'],
      subject: 'Hello',
      html: '<p>Hi</p>',
      text: 'Hi',
    });
  });

  it('answers false instead of throwing when Resend refuses or cannot be reached', async () => {
    const email = service('re_key', 'BlueRise <hello@example.com>');
    fetchMock.mockResolvedValueOnce({ ok: false, status: 422 });
    expect(await email.send(EMAIL)).toBe(false);
    fetchMock.mockRejectedValueOnce(new TypeError('network'));
    expect(await email.send(EMAIL)).toBe(false);
  });
});
