import type { MigrationInterface, QueryRunner } from 'typeorm';

export class ExpandJobSeekerContact1788700700000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    // Keep old rows intact. Required fields are validated on new submissions.
    // IF EXISTS / IF NOT EXISTS: Supabase had the ZIP rule removed by hand before this ran.
    await queryRunner.query(`ALTER TABLE "job_seeker_submissions"
 DROP CONSTRAINT IF EXISTS "job_seeker_submissions_zip_check",
 ALTER COLUMN "zip" TYPE varchar(20),
 ADD COLUMN IF NOT EXISTS "title_prefix" varchar(5),
 ADD COLUMN IF NOT EXISTS "middle_name" varchar(80),
 ADD COLUMN IF NOT EXISTS "preferred_name" varchar(80),
 ADD COLUMN IF NOT EXISTS "address_line_1" varchar(160),
 ADD COLUMN IF NOT EXISTS "address_line_2" varchar(160),
 ADD COLUMN IF NOT EXISTS "city" varchar(100),
 ADD COLUMN IF NOT EXISTS "state_province" varchar(100),
 ADD COLUMN IF NOT EXISTS "country" varchar(100)`);
  }
  async down(queryRunner: QueryRunner): Promise<void> {
    // Refuse rollback if any international postal codes cannot fit the old schema.
    await queryRunner.query(
      `ALTER TABLE "job_seeker_submissions" ADD CONSTRAINT "job_seeker_submissions_zip_check" CHECK ("zip" ~ '^[0-9]{5}$')`,
    );
    await queryRunner.query(`ALTER TABLE "job_seeker_submissions"
 ALTER COLUMN "zip" TYPE varchar(5),
 DROP COLUMN "title_prefix",
 DROP COLUMN "middle_name",
 DROP COLUMN "preferred_name",
 DROP COLUMN "address_line_1",
 DROP COLUMN "address_line_2",
 DROP COLUMN "city",
 DROP COLUMN "state_province",
 DROP COLUMN "country"`);
  }
}
