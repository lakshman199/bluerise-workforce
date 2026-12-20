import { APP_ENVIRONMENTS } from '@bluerise/shared-config';
import { z } from 'zod';

const port = z.coerce.number().int().min(1).max(65535);

/**
 * The complete contract between this process and its environment.
 *
 * Every variable the API reads is declared here. Validation runs once at boot and the
 * process refuses to start on a bad value, which turns a class of runtime failures into a
 * startup failure with a readable message.
 */
export const environmentSchema = z
  .object({
    APP_ENV: z.enum(APP_ENVIRONMENTS).default('development'),
    APP_NAME: z.string().min(1).default('bluerise-api'),
    APP_VERSION: z.string().min(1).default('0.1.0'),

    API_PORT: port.default(4300),
    API_HOST: z.string().min(1).default('0.0.0.0'),

    FRONTEND_URL: z.string().url().default('http://localhost:4200'),
    CORS_ALLOWED_ORIGINS: z.string().default('http://localhost:4200'),

    DATABASE_URL: z.string().min(1),
    DATABASE_SSL: z.enum(['true', 'false']).default('false'),
    DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),
    DATABASE_LOG_QUERIES: z.enum(['true', 'false']).default('false'),

    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    LOG_PRETTY: z.enum(['true', 'false']).default('false'),

    RATE_LIMIT_TTL_SECONDS: z.coerce.number().int().min(1).default(60),
    RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(120),

    SWAGGER_ENABLED: z.enum(['true', 'false']).default('true'),

    // Optional: without it the API still starts and AI pitch writing answers 503.
    ANTHROPIC_API_KEY: z
      .string()
      .optional()
      .transform((value) => (value?.trim() ? value.trim() : undefined)),

    // Optional: Supabase Auth, to check who is logged in. Both are public values (the
    // website ships them too). Without them, saved resumes answer 503.
    SUPABASE_URL: z
      .string()
      .optional()
      .transform((value) =>
        value?.trim() ? value.trim().replace(/\/+$/, '') : undefined,
      )
      .pipe(z.string().url().optional()),
    SUPABASE_PUBLISHABLE_KEY: z
      .string()
      .optional()
      .transform((value) => (value?.trim() ? value.trim() : undefined)),
    // Optional and SECRET: lets the API write resume photos to Supabase Storage. Never
    // log it or send it to the browser. Without it, saving photos answers 503.
    SUPABASE_SECRET_KEY: z
      .string()
      .optional()
      .transform((value) => (value?.trim() ? value.trim() : undefined)),

    // Optional and SECRET: lets the API send its own emails (the work email check of
    // employer companies) through Resend. Without it, that check answers 503 and workers
    // ask their employer to approve them instead.
    RESEND_API_KEY: z
      .string()
      .optional()
      .transform((value) => (value?.trim() ? value.trim() : undefined)),
    // The sender, e.g. "BlueRise Workforce <no-reply@your-verified-domain>". Its domain
    // must be verified in Resend. Required when RESEND_API_KEY is set.
    EMAIL_FROM: z
      .string()
      .optional()
      .transform((value) => (value?.trim() ? value.trim() : undefined)),
  })
  .superRefine((value, ctx) => {
    if (value.RESEND_API_KEY && !value.EMAIL_FROM) {
      ctx.addIssue({
        code: 'custom',
        path: ['EMAIL_FROM'],
        message:
          'Set EMAIL_FROM (a sender on a domain verified in Resend) with RESEND_API_KEY.',
      });
    }
    // A wildcard origin on a credentialed API defeats the point of CORS. Blocking it in
    // the schema means it cannot be reached by a hurried environment edit.
    const isProductionLike =
      value.APP_ENV === 'production' || value.APP_ENV === 'staging';
    if (isProductionLike && value.CORS_ALLOWED_ORIGINS.trim() === '*') {
      ctx.addIssue({
        code: 'custom',
        path: ['CORS_ALLOWED_ORIGINS'],
        message: 'A wildcard CORS origin is not permitted outside development.',
      });
    }
  });

export type ValidatedEnvironment = z.infer<typeof environmentSchema>;

export function validateEnvironment(raw: Record<string, unknown>): ValidatedEnvironment {
  const result = environmentSchema.safeParse(raw);

  if (!result.success) {
    // Sorted by variable name so the same misconfiguration always produces the same
    // message, which makes it searchable and diffable across deployments.
    const details = result.error.issues
      .map((issue) => ({
        variable: issue.path.join('.') || '(root)',
        message: issue.message,
      }))
      .sort((a, b) => a.variable.localeCompare(b.variable))
      .map((issue) => `  - ${issue.variable}: ${issue.message}`)
      .join('\n');
    throw new Error(
      `Invalid environment configuration:\n${details}\n\nCopy .env.example to .env and fill in the missing values.`,
    );
  }

  return result.data;
}
