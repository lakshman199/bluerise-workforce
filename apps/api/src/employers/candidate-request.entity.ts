import type { CandidateRequestStatus } from '@bluerise/shared-types';
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

/** An employer asking BlueRise for one job seeker. One row per employer and person. */
@Entity({ name: 'candidate_requests' })
export class CandidateRequestRow {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'employer_id', type: 'uuid' })
  employerId: string;

  /** Null once the job seeker deletes their resume. */
  @Column({ name: 'resume_id', type: 'uuid', nullable: true })
  resumeId: string | null;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @Column({ name: 'requested_by_email', type: 'varchar', length: 254, default: '' })
  requestedByEmail: string;

  @Column({ type: 'varchar', length: 1000, default: '' })
  note: string;

  @Column({ type: 'varchar', length: 16, default: 'new' })
  status: CandidateRequestStatus;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
