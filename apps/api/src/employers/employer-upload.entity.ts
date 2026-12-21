import type { ParsedResume } from '@bluerise/shared-types';
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

/** A resume an employer uploaded for one of their own people. */
@Entity({ name: 'employer_uploads' })
export class EmployerUploadRow {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'employer_id', type: 'uuid' })
  employerId: string;

  /** The employer account that uploaded it. */
  @Column({ name: 'uploaded_by', type: 'uuid' })
  uploadedBy: string;

  @Column({ name: 'file_name', type: 'varchar', length: 255 })
  fileName: string;

  @Column({ name: 'resume_text', type: 'text' })
  resumeText: string;

  @Column({ type: 'jsonb' })
  parsed: ParsedResume;

  // Copied out of `parsed` for lists and search.
  @Column({ name: 'full_name', type: 'varchar', length: 170, default: '' })
  fullName: string;

  @Column({ type: 'varchar', length: 254, default: '' })
  email: string;

  @Column({ type: 'varchar', length: 40, default: '' })
  phone: string;

  @Column({ type: 'varchar', length: 120, default: '' })
  title: string;

  @Column({ type: 'varchar', length: 120, default: '' })
  city: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
