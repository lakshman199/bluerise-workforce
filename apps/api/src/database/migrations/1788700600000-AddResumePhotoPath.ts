import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Where a saved resume's profile photo is kept in Supabase Storage (private bucket
 * `resume-photos`, one file per person). Null when no photo is saved.
 */
export class AddResumePhotoPath1788700600000 implements MigrationInterface {
  name = 'AddResumePhotoPath1788700600000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE "resumes" ADD COLUMN "photo_path" character varying(255)',
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "resumes" DROP COLUMN "photo_path"');
  }
}
