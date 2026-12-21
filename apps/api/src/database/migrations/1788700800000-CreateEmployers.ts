import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Employer companies, the workers linked to them, and the 6-digit codes of the work email
 * check.
 *
 * - `employers`: one company profile per employer account (`owner_user_id`). The random
 *   `company_code` is what workers type in. `email_domain` is taken from the owner's
 *   verified login email (never typed in), and is unique, so two companies cannot both
 *   claim acme.com.
 * - `employer_members`: one row per worker (`user_id` is unique, so a person belongs to at
 *   most one company). `pending` until the work email is confirmed or the employer
 *   approves; employers only ever see rows with their own `employer_id`.
 * - `work_email_codes`: only a hash of each code is stored, with an expiry and a count of
 *   wrong attempts.
 *
 * User IDs are Supabase Auth IDs, without a foreign key to `auth.users`: that schema only
 * exists on Supabase, and local PostgreSQL runs the same migrations.
 */
export class CreateEmployers1788700800000 implements MigrationInterface {
  name = 'CreateEmployers1788700800000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "employers" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "owner_user_id" uuid NOT NULL,
        "company_code" character varying(16) NOT NULL,
        "company_name" character varying(120) NOT NULL,
        "industry" character varying(120),
        "company_size" character varying(16),
        "website" character varying(255),
        "phone_country" character varying(2),
        "phone" character varying(32),
        "city" character varying(120),
        "state" character varying(2),
        "about" character varying(1000),
        "email_domain" character varying(253),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "employers_owner_user_id_key" UNIQUE ("owner_user_id"),
        CONSTRAINT "employers_company_code_key" UNIQUE ("company_code"),
        CONSTRAINT "employers_email_domain_key" UNIQUE ("email_domain")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "employer_members" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "employer_id" uuid NOT NULL REFERENCES "employers" ("id") ON DELETE CASCADE,
        "user_id" uuid NOT NULL,
        "status" character varying(16) NOT NULL,
        "method" character varying(32) NOT NULL,
        "name" character varying(170) NOT NULL DEFAULT '',
        "login_email" character varying(254) NOT NULL DEFAULT '',
        "work_email" character varying(254),
        "confirmed_at" TIMESTAMPTZ,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "employer_members_user_id_key" UNIQUE ("user_id"),
        CONSTRAINT "employer_members_status_check" CHECK ("status" IN ('active', 'pending')),
        CONSTRAINT "employer_members_method_check"
          CHECK ("method" IN ('work_email', 'employer_approval'))
      )
    `);
    await queryRunner.query(
      'CREATE INDEX "employer_members_employer_id_idx" ON "employer_members" ("employer_id", "status")',
    );

    await queryRunner.query(`
      CREATE TABLE "work_email_codes" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "employer_id" uuid NOT NULL REFERENCES "employers" ("id") ON DELETE CASCADE,
        "work_email" character varying(254) NOT NULL,
        "code_hash" character varying(64) NOT NULL,
        "attempts" smallint NOT NULL DEFAULT 0,
        "expires_at" TIMESTAMPTZ NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      'CREATE INDEX "work_email_codes_user_id_idx" ON "work_email_codes" ("user_id", "created_at")',
    );

    // Supabase serves the public schema through its Data API. Row level security with no
    // policies lets that API read nothing; the NestJS API connects as the table owner,
    // which RLS does not restrict (see docs/DEPLOYMENT.md).
    for (const table of ['employers', 'employer_members', 'work_email_codes']) {
      await queryRunner.query(`ALTER TABLE "${table}" ENABLE ROW LEVEL SECURITY`);
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE "work_email_codes"');
    await queryRunner.query('DROP TABLE "employer_members"');
    await queryRunner.query('DROP TABLE "employers"');
  }
}
