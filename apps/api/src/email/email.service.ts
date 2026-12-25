import { Injectable, Logger } from '@nestjs/common';

import { AppConfigService } from '../config/app-config.service';

const RESEND_URL = 'https://api.resend.com/emails';
const TIMEOUT_MS = 10_000;

export interface OutgoingEmail {
  to: string;
  subject: string;
  html: string;
  text: string;
  /**
   * Resend sends one email per key within 24 hours, so a retried request never sends the
   * same email twice.
   */
  idempotencyKey: string;
}

/**
 * Sends email through Resend's REST API with RESEND_API_KEY, from EMAIL_FROM. Without both,
 * it is switched off and `send` answers false. Never logs addresses, contents or provider
 * replies: they hold personal details.
 */
@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  constructor(private readonly config: AppConfigService) {}

  get enabled(): boolean {
    const { resendApiKey, from } = this.config.email;
    return !!resendApiKey && !!from;
  }

  /** True when Resend accepted the email; false when off or it failed (never throws). */
  async send(email: OutgoingEmail): Promise<boolean> {
    const { resendApiKey, from } = this.config.email;
    if (!resendApiKey || !from) return false;
    try {
      const response = await fetch(RESEND_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': email.idempotencyKey,
        },
        body: JSON.stringify({
          from,
          to: [email.to],
          subject: email.subject,
          html: email.html,
          text: email.text,
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!response.ok) {
        this.logger.warn(`Resend answered ${response.status}`);
        return false;
      }
      return true;
    } catch (error) {
      this.logger.warn(`Sending email failed: ${(error as Error).name}`);
      return false;
    }
  }
}
