import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Resumes employers upload for their own people (`employer_uploads`).
 *
 * Also removes three tables an earlier, abandoned design created on some databases
 * (`employer_members`, `work_email_codes`, `candidate_requests`). They were never used by
 * released code and hold no data. `IF EXISTS` keeps this safe where they never existed.
 *
 * Each upload keeps the text pulled out of the file and what Gemini read from it. The
 * original file, photos and videos are not stored. One resume per email per company: an
 * upload with the same email replaces the earlier one.
 */
export class CreateEmployerUploads1788701000000 implements MigrationInterface {
  name = 'CreateEmployerUploads1788701000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS "candidate_requests"');
    await queryRunner.query('DROP TABLE IF EXISTS "work_email_codes"');
    await queryRunner.query('DROP TABLE IF EXISTS "employer_members"');

    await queryRunner.query(`
      CREATE TABLE "employer_uploads" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "employer_id" uuid NOT NULL REFERENCES "employers" ("id") ON DELETE CASCADE,
        "uploaded_by" uuid NOT NULL,
        "file_name" character varying(255) NOT NULL,
        "resume_text" text NOT NULL,
        "parsed" jsonb NOT NULL,
        "full_name" character varying(170) NOT NULL DEFAULT '',
        "email" character varying(254) NOT NULL DEFAULT '',
        "phone" character varying(40) NOT NULL DEFAULT '',
        "title" character varying(120) NOT NULL DEFAULT '',
        "city" character varying(120) NOT NULL DEFAULT '',
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      'CREATE INDEX "employer_uploads_employer_idx" ON "employer_uploads" ("employer_id", "updated_at")',
    );
    // Partial unique index: one resume per email per company; uploads without an email
    // are always new rows.
    await queryRunner.query(
      `CREATE UNIQUE INDEX "employer_uploads_employer_email_key" ON "employer_uploads" ("employer_id", lower("email")) WHERE "email" <> ''`,
    );
    // Same as the other tables: Supabase's Data API reads nothing; the API is the owner.
    await queryRunner.query('ALTER TABLE "employer_uploads" ENABLE ROW LEVEL SECURITY');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE "employer_uploads"');
  }
}
