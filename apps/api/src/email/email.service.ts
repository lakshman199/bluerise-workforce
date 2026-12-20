import {
  BadGatewayException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';

import { AppConfigService } from '../config/app-config.service';

const RESEND_URL = 'https://api.resend.com/emails';
const SEND_TIMEOUT_MS = 10_000;

export interface OutgoingEmail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/**
 * Sends the API's own emails through Resend's HTTP API.
 *
 * Login and sign-up emails are not sent here: Supabase Auth sends those itself (through
 * its own SMTP settings). This is for emails only our API knows about, such as the work
 * email check of employer companies.
 */
@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  constructor(private readonly config: AppConfigService) {}

  get enabled(): boolean {
    const { resendApiKey, from } = this.config.email;
    return !!resendApiKey && !!from;
  }

  async send(email: OutgoingEmail): Promise<void> {
    const { resendApiKey, from } = this.config.email;
    if (!resendApiKey || !from) {
      throw new ServiceUnavailableException('Sending emails is not switched on yet.');
    }

    let response: Response;
    try {
      response = await fetch(RESEND_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from,
          to: [email.to],
          subject: email.subject,
          text: email.text,
          html: email.html,
        }),
        signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
      });
    } catch (error) {
      this.logger.error(`Could not reach Resend: ${(error as Error).name}`);
      throw new BadGatewayException(
        'We could not send the email right now. Please try again.',
      );
    }

    if (response.ok) {
      // Never log the address or the message: they are personal data.
      this.logger.log('Email sent');
      return;
    }
    if (response.status === 401 || response.status === 403) {
      this.logger.error(
        `Resend refused the request (${response.status}); check RESEND_API_KEY and that the EMAIL_FROM domain is verified.`,
      );
      throw new ServiceUnavailableException(
        'Sending emails is not set up correctly on our side. Please try again later.',
      );
    }
    if (response.status === 429) {
      // Resend's free plan stops at 100 emails a day; this is usually that limit.
      this.logger.warn('Resend rate or daily limit reached');
      throw new ServiceUnavailableException(
        'We have sent too many emails today. Please try again tomorrow, or ask your employer to approve you.',
      );
    }
    this.logger.error(`Resend answered ${response.status}`);
    throw new BadGatewayException(
      'We could not send the email right now. Please try again.',
    );
  }
}
