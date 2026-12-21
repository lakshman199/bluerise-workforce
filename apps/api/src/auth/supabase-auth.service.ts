import {
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';

import { AppConfigService } from '../config/app-config.service';

/** The logged-in person, as Supabase Auth reports them. */
export interface AuthUser {
  id: string;
  email: string | null;
  /**
   * From Supabase `app_metadata.role`, e.g. 'admin'. Only the project (dashboard, SQL or
   * secret key) can set app_metadata; a person cannot change it about themselves.
   */
  role: string | null;
  /**
   * 'employer' or 'job_seeker', from `user_metadata.account_type` as chosen at sign-up.
   * People can edit their own user_metadata, so this only says which pages to offer. It is
   * never enough on its own to see someone else's data.
   */
  accountType: 'employer' | 'job_seeker';
  /** First and last name from sign-up (user_metadata); may be empty. */
  name: string;
  /** Company name employers gave at sign-up (user_metadata); may be empty. */
  companyName: string;
  /** True once Supabase has confirmed they own `email`. */
  emailConfirmed: boolean;
}

const CHECK_TIMEOUT_MS = 5_000;
/** A checked token is trusted this long, so a burst of requests asks Supabase once. */
const CACHE_MS = 60_000;
const CACHE_MAX_ENTRIES = 500;

/**
 * Checks a Supabase Auth access token by asking Supabase who it belongs to
 * (`GET /auth/v1/user`). This works whatever signing keys the project uses and also
 * rejects tokens from sessions that were logged out.
 */
@Injectable()
export class SupabaseAuthService {
  private readonly logger = new Logger(SupabaseAuthService.name);
  private readonly cache = new Map<string, { user: AuthUser; until: number }>();

  constructor(private readonly config: AppConfigService) {}

  get enabled(): boolean {
    const { supabaseUrl, supabasePublishableKey } = this.config.auth;
    return !!supabaseUrl && !!supabasePublishableKey;
  }

  async verify(token: string): Promise<AuthUser> {
    const { supabaseUrl, supabasePublishableKey } = this.config.auth;
    if (!supabaseUrl || !supabasePublishableKey) {
      throw new ServiceUnavailableException('Saving resumes is not switched on yet.');
    }

    const cached = this.cache.get(token);
    if (cached && cached.until > Date.now()) {
      return cached.user;
    }

    let response: Response;
    try {
      response = await fetch(`${supabaseUrl}/auth/v1/user`, {
        headers: { apikey: supabasePublishableKey, Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(CHECK_TIMEOUT_MS),
      });
    } catch (error) {
      this.logger.warn(`Supabase Auth check failed: ${(error as Error).name}`);
      throw new ServiceUnavailableException(
        'We could not check your login right now. Please try again.',
      );
    }

    if (response.status === 401 && (await isBadApiKey(response))) {
      // Our SUPABASE_PUBLISHABLE_KEY is wrong: a setup problem, not the visitor's login.
      this.logger.error('Supabase rejected SUPABASE_PUBLISHABLE_KEY (Invalid API key)');
      throw new ServiceUnavailableException(
        'Login checking is not set up correctly on our side. Please try again later.',
      );
    }
    if (response.status === 401 || response.status === 403) {
      throw new UnauthorizedException('Your session has expired. Please log in again.');
    }
    if (!response.ok) {
      this.logger.warn(`Supabase Auth check answered ${response.status}`);
      throw new ServiceUnavailableException(
        'We could not check your login right now. Please try again.',
      );
    }

    const body = (await response.json()) as {
      id?: unknown;
      email?: unknown;
      email_confirmed_at?: unknown;
      app_metadata?: { role?: unknown } | null;
      user_metadata?: Record<string, unknown> | null;
    };
    if (typeof body.id !== 'string' || !body.id) {
      throw new UnauthorizedException('Your session has expired. Please log in again.');
    }
    const meta = body.user_metadata ?? {};
    const user: AuthUser = {
      id: body.id,
      email: typeof body.email === 'string' ? body.email : null,
      role: typeof body.app_metadata?.role === 'string' ? body.app_metadata.role : null,
      accountType: meta['account_type'] === 'employer' ? 'employer' : 'job_seeker',
      name: [text(meta['first_name']), text(meta['last_name'])].filter(Boolean).join(' '),
      companyName: text(meta['company_name'], 120),
      emailConfirmed:
        typeof body.email_confirmed_at === 'string' && !!body.email_confirmed_at,
    };
    this.remember(token, user);
    return user;
  }

  private remember(token: string, user: AuthUser): void {
    if (this.cache.size >= CACHE_MAX_ENTRIES) {
      const now = Date.now();
      for (const [key, entry] of this.cache) {
        if (entry.until <= now) this.cache.delete(key);
      }
      if (this.cache.size >= CACHE_MAX_ENTRIES) this.cache.clear();
    }
    this.cache.set(token, { user, until: Date.now() + CACHE_MS });
  }
}

/** Supabase answers 401 "Invalid API key" when the project key (not the login) is wrong. */
async function isBadApiKey(response: Response): Promise<boolean> {
  try {
    const body = (await response.clone().json()) as { message?: unknown };
    return typeof body.message === 'string' && /invalid api key/i.test(body.message);
  } catch {
    return false;
  }
}

function text(value: unknown, max = 80): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}
