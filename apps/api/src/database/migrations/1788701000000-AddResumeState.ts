import { resumeStateCode } from '@bluerise/shared-types';
import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * The job seeker's state ("NJ", "OUTSIDE_US", or null), copied out of the resume data so
 * the admin map can count resumes per state quickly. Fills it in for resumes already saved,
 * including older ones that only have a "City, State" location text.
 *
 * Numbered after every migration on main and on feature/employer-companies (their
 * numbers clashed). "IF NOT EXISTS" lets it run safely on a database that already ran
 * it under an older number.
 */
export class AddResumeState1788701000000 implements MigrationInterface {
  name = 'AddResumeState1788701000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE "resumes" ADD COLUMN IF NOT EXISTS "state" character varying(16)',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_resumes_state" ON "resumes" ("state")',
    );

    const rows = (await queryRunner.query('SELECT "id", "data" FROM "resumes"')) as {
      id: string;
      data: Record<string, unknown>;
    }[];
    for (const row of rows) {
      const state = resumeStateCode(row.data);
      if (state) {
        await queryRunner.query('UPDATE "resumes" SET "state" = $1 WHERE "id" = $2', [
          state,
          row.id,
        ]);
      }
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_resumes_state"');
    await queryRunner.query('ALTER TABLE "resumes" DROP COLUMN IF EXISTS "state"');
  }
}
