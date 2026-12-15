import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Saved resume builder answers, one row per logged-in job seeker.
 *
 * `user_id` is the person's Supabase Auth user ID. There is no foreign key to
 * `auth.users`: that schema only exists on Supabase, and local PostgreSQL must run the same
 * migrations. The API checks the login token before every read or write.
 */
export class CreateResumes1788700500000 implements MigrationInterface {
  name = 'CreateResumes1788700500000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "resumes" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "data" jsonb NOT NULL,
        "category" character varying(120),
        "position_type" character varying(120),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "resumes_user_id_key" UNIQUE ("user_id"),
        CONSTRAINT "resumes_data_object_check" CHECK (jsonb_typeof("data") = 'object')
      )
    `);
    // Supabase serves the public schema through its Data API. Row level security with no
    // policies lets that API read nothing; the NestJS API connects as the table owner,
    // which RLS does not restrict (see docs/DEPLOYMENT.md).
    await queryRunner.query('ALTER TABLE "resumes" ENABLE ROW LEVEL SECURITY');
    await queryRunner.query(
      'CREATE INDEX "resumes_category_position_idx" ON "resumes" ("category", "position_type")',
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE "resumes"');
  }
}
