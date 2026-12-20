import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Candidate requests: an employer saw a job seeker without personal details and asks
 * BlueRise for them. BlueRise admins follow up by hand and track the status.
 *
 * - One request per employer and resume (asking again keeps the first one).
 * - `resume_id` becomes null if the job seeker deletes their resume, so the record of the
 *   request stays; `user_id` keeps who it was.
 * - `requested_by_email` is the employer's login email when they asked, so admins can
 *   reply to them.
 */
export class CreateCandidateRequests1788700900000 implements MigrationInterface {
  name = 'CreateCandidateRequests1788700900000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "candidate_requests" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "employer_id" uuid NOT NULL REFERENCES "employers" ("id") ON DELETE CASCADE,
        "resume_id" uuid REFERENCES "resumes" ("id") ON DELETE SET NULL,
        "user_id" uuid NOT NULL,
        "requested_by_email" character varying(254) NOT NULL DEFAULT '',
        "note" character varying(1000) NOT NULL DEFAULT '',
        "status" character varying(16) NOT NULL DEFAULT 'new',
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "candidate_requests_employer_user_key" UNIQUE ("employer_id", "user_id"),
        CONSTRAINT "candidate_requests_status_check"
          CHECK ("status" IN ('new', 'contacted', 'placed', 'closed'))
      )
    `);
    await queryRunner.query(
      'CREATE INDEX "candidate_requests_status_idx" ON "candidate_requests" ("status", "created_at")',
    );
    // Same as the other tables: Supabase's Data API reads nothing; the API is the owner.
    await queryRunner.query('ALTER TABLE "candidate_requests" ENABLE ROW LEVEL SECURITY');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE "candidate_requests"');
  }
}
