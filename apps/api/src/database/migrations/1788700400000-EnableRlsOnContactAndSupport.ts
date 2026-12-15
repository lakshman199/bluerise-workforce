import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Turns on row level security for the two tables created before RLS was part of our
 * migrations. Supabase serves the public schema through its Data API; RLS with no
 * policies lets that API read nothing. The NestJS API connects as the table owner, which
 * RLS does not restrict, so the contact form and support tickets keep working
 * (see docs/DEPLOYMENT.md).
 *
 * Safe to run on a database where RLS was already enabled by hand: enabling it again
 * changes nothing.
 */
export class EnableRlsOnContactAndSupport1788700400000 implements MigrationInterface {
  name = 'EnableRlsOnContactAndSupport1788700400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE "contact_submissions" ENABLE ROW LEVEL SECURITY',
    );
    await queryRunner.query('ALTER TABLE "support_tickets" ENABLE ROW LEVEL SECURITY');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "support_tickets" DISABLE ROW LEVEL SECURITY');
    await queryRunner.query(
      'ALTER TABLE "contact_submissions" DISABLE ROW LEVEL SECURITY',
    );
  }
}
