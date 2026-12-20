import type { EmployerMemberMethod, EmployerMemberStatus } from '@bluerise/shared-types';
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

/** A worker linked to (or asking to join) one employer. One row per person at most. */
@Entity({ name: 'employer_members' })
export class EmployerMemberRow {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'employer_id', type: 'uuid' })
  employerId: string;

  @Column({ name: 'user_id', type: 'uuid', unique: true })
  userId: string;

  @Column({ type: 'varchar', length: 16 })
  status: EmployerMemberStatus;

  @Column({ type: 'varchar', length: 32 })
  method: EmployerMemberMethod;

  /** Copied from the worker's account when they join, so the employer knows who it is. */
  @Column({ type: 'varchar', length: 170, default: '' })
  name: string;

  @Column({ name: 'login_email', type: 'varchar', length: 254, default: '' })
  loginEmail: string;

  @Column({ name: 'work_email', type: 'varchar', length: 254, nullable: true })
  workEmail: string | null;

  @Column({ name: 'confirmed_at', type: 'timestamptz', nullable: true })
  confirmedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
