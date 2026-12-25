import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Invitations for people whose employer uploaded their resume.
 *
 * - `invited_at`: when the "your BlueRise profile is ready" email was sent; null until then.
 *   One email per upload: uploading the same person again does not send another.
 * - `user_id`: the Supabase Auth ID of the job seeker who logged in with the upload's email
 *   (verified by Supabase). Set when they open or save the resume builder. The employer
 *   then sees that person's own saved BlueRise resume instead of the converted upload.
 *
 * `IF NOT EXISTS` makes it safe to run again where part of it was already applied.
 */
export class AddEmployerUploadInvites1788702200000 implements MigrationInterface {
  name = 'AddEmployerUploadInvites1788702200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "employer_uploads"
 ADD COLUMN IF NOT EXISTS "invited_at" TIMESTAMPTZ,
 ADD COLUMN IF NOT EXISTS "user_id" uuid`);
    // Finds a job seeker's uploads by email across every company.
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "employer_uploads_email_idx" ON "employer_uploads" ("email") WHERE "email" <> ''`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "employer_uploads_user_id_idx" ON "employer_uploads" ("user_id") WHERE "user_id" IS NOT NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX IF EXISTS "employer_uploads_user_id_idx"');
    await queryRunner.query('DROP INDEX IF EXISTS "employer_uploads_email_idx"');
    await queryRunner.query(`ALTER TABLE "employer_uploads"
 DROP COLUMN IF EXISTS "user_id",
 DROP COLUMN IF EXISTS "invited_at"`);
  }
}
