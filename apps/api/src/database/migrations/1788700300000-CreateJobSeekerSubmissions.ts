import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Job seeker (talent pool) applications collected from /job-seekers/apply.
 *
 * The optional resume is stored in the row itself (bytea, capped at 4 MB by the API) so
 * no separate file store is needed. There is no public read path; applications stay in
 * PostgreSQL until a later administrative surface exists.
 */
export class CreateJobSeekerSubmissions1788700300000 implements MigrationInterface {
  name = 'CreateJobSeekerSubmissions1788700300000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "job_seeker_submissions" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "first_name" character varying(80) NOT NULL,
        "last_name" character varying(80) NOT NULL,
        "phone" character varying(32) NOT NULL,
        "email" character varying(254),
        "zip" character varying(5) NOT NULL,
        "work_status" character varying(16) NOT NULL,
        "roles" text[] NOT NULL,
        "role_other" character varying(80),
        "experience_years" numeric(4,1),
        "expected_hourly_pay" numeric(7,2),
        "certifications" text[] NOT NULL DEFAULT '{}',
        "certification_other" character varying(100),
        "languages" character varying(100),
        "days" text[] NOT NULL,
        "shifts" text[] NOT NULL,
        "job_type" character varying(16) NOT NULL,
        "earliest_start" date,
        "travel_miles" smallint,
        "has_car" boolean,
        "work_authorized" boolean NOT NULL,
        "resume_file_name" character varying(255),
        "resume_content_type" character varying(128),
        "resume_size_bytes" integer,
        "resume_data" bytea,
        "consented_at" TIMESTAMPTZ NOT NULL,
        "source_ip_hash" character varying(64),
        "user_agent" character varying(512),
        "status" character varying(32) NOT NULL DEFAULT 'received',
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "job_seeker_submissions_status_check" CHECK ("status" IN ('received')),
        CONSTRAINT "job_seeker_submissions_zip_check" CHECK ("zip" ~ '^[0-9]{5}$'),
        CONSTRAINT "job_seeker_submissions_roles_check" CHECK (cardinality("roles") > 0),
        CONSTRAINT "job_seeker_submissions_resume_size_check"
          CHECK ("resume_size_bytes" IS NULL OR "resume_size_bytes" <= 4194304)
      )
    `);
    // Supabase serves the public schema through its Data API. Row level security with no
    // policies lets that API read nothing; the NestJS API connects as the table owner,
    // which RLS does not restrict (see docs/DEPLOYMENT.md).
    await queryRunner.query(
      'ALTER TABLE "job_seeker_submissions" ENABLE ROW LEVEL SECURITY',
    );
    await queryRunner.query(`
      CREATE INDEX "job_seeker_submissions_created_at_idx"
        ON "job_seeker_submissions" ("created_at" DESC)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS "job_seeker_submissions"');
  }
}
