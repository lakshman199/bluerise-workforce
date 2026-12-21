import { resumeCountryCode, resumeStateCode } from '@bluerise/shared-types';
import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * The job seeker's country ("US", "IN", or null), copied out of the resume data so the
 * admin globe can count resumes per country quickly. Also refreshes the state column,
 * which now only holds US states: resumes saved as "Outside the US" get no state.
 * Rerunnable (IF NOT EXISTS), like 1788702000000-AddResumeState.
 */
export class AddResumeCountry1788702100000 implements MigrationInterface {
  name = 'AddResumeCountry1788702100000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE "resumes" ADD COLUMN IF NOT EXISTS "country" character varying(2)',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_resumes_country" ON "resumes" ("country")',
    );

    const rows = (await queryRunner.query('SELECT "id", "data" FROM "resumes"')) as {
      id: string;
      data: Record<string, unknown>;
    }[];
    for (const row of rows) {
      await queryRunner.query(
        'UPDATE "resumes" SET "country" = $1, "state" = $2 WHERE "id" = $3',
        [resumeCountryCode(row.data), resumeStateCode(row.data), row.id],
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_resumes_country"');
    await queryRunner.query('ALTER TABLE "resumes" DROP COLUMN IF EXISTS "country"');
  }
}
