import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type {
  JobSeekerCertification,
  JobSeekerDay,
  JobSeekerJobType,
  JobSeekerRole,
  JobSeekerShift,
  JobSeekerSubmissionStatus,
  JobSeekerWorkStatus,
} from '@bluerise/shared-types';

/** PostgreSQL returns NUMERIC as a string; keep it a number in the application. */
const numericTransformer = {
  to: (value: number | null) => value,
  from: (value: string | null) => (value === null ? null : Number(value)),
};

@Entity({ name: 'job_seeker_submissions' })
export class JobSeekerSubmission {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'title_prefix', type: 'varchar', length: 5, nullable: true })
  titlePrefix: string | null;

  @Column({ name: 'middle_name', type: 'varchar', length: 80, nullable: true })
  middleName: string | null;

  @Column({ name: 'preferred_name', type: 'varchar', length: 80, nullable: true })
  preferredName: string | null;

  @Column({ name: 'address_line_1', type: 'varchar', length: 160, nullable: true })
  addressLine1: string | null;

  @Column({ name: 'address_line_2', type: 'varchar', length: 160, nullable: true })
  addressLine2: string | null;

  @Column({ name: 'city', type: 'varchar', length: 100, nullable: true })
  city: string | null;

  @Column({ name: 'state_province', type: 'varchar', length: 100, nullable: true })
  stateProvince: string | null;

  @Column({ name: 'country', type: 'varchar', length: 100, nullable: true })
  country: string | null;

  @Column({ name: 'first_name', type: 'varchar', length: 80 })
  firstName: string;

  @Column({ name: 'last_name', type: 'varchar', length: 80 })
  lastName: string;

  @Column({ type: 'varchar', length: 32 })
  phone: string;

  @Column({ type: 'varchar', length: 254, nullable: true })
  email: string | null;

  @Column({ name: 'zip', type: 'varchar', length: 20 })
  postalCode: string;

  @Column({ name: 'work_status', type: 'varchar', length: 16 })
  workStatus: JobSeekerWorkStatus;

  @Column({ type: 'text', array: true })
  roles: JobSeekerRole[];

  @Column({ name: 'role_other', type: 'varchar', length: 80, nullable: true })
  roleOther: string | null;

  @Column({
    name: 'experience_years',
    type: 'numeric',
    precision: 4,
    scale: 1,
    nullable: true,
    transformer: numericTransformer,
  })
  experienceYears: number | null;

  @Column({
    name: 'expected_hourly_pay',
    type: 'numeric',
    precision: 7,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  expectedHourlyPay: number | null;

  @Column({ type: 'text', array: true })
  certifications: JobSeekerCertification[];

  @Column({ name: 'certification_other', type: 'varchar', length: 100, nullable: true })
  certificationOther: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  languages: string | null;

  @Column({ type: 'text', array: true })
  days: JobSeekerDay[];

  @Column({ type: 'text', array: true })
  shifts: JobSeekerShift[];

  @Column({ name: 'job_type', type: 'varchar', length: 16 })
  jobType: JobSeekerJobType;

  @Column({ name: 'earliest_start', type: 'date', nullable: true })
  earliestStart: string | null;

  @Column({ name: 'travel_miles', type: 'smallint', nullable: true })
  travelMiles: number | null;

  @Column({ name: 'has_car', type: 'boolean', nullable: true })
  hasCar: boolean | null;

  @Column({ name: 'work_authorized', type: 'boolean' })
  workAuthorized: boolean;

  @Column({ name: 'resume_file_name', type: 'varchar', length: 255, nullable: true })
  resumeFileName: string | null;

  @Column({ name: 'resume_content_type', type: 'varchar', length: 128, nullable: true })
  resumeContentType: string | null;

  @Column({ name: 'resume_size_bytes', type: 'integer', nullable: true })
  resumeSizeBytes: number | null;

  /** The resume file itself. Never selected by default, so listings stay light. */
  @Column({ name: 'resume_data', type: 'bytea', nullable: true, select: false })
  resumeData: Buffer | null;

  @Column({ name: 'consented_at', type: 'timestamptz' })
  consentedAt: Date;

  @Column({ name: 'source_ip_hash', type: 'varchar', length: 64, nullable: true })
  sourceIpHash: string | null;

  @Column({ name: 'user_agent', type: 'varchar', length: 512, nullable: true })
  userAgent: string | null;

  @Column({ type: 'varchar', length: 32, default: 'received' })
  status: JobSeekerSubmissionStatus;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
