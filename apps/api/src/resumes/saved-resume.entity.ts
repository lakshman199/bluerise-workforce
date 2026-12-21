import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

/** One saved resume per logged-in job seeker (`user_id` is their Supabase Auth user ID). */
@Entity({ name: 'resumes' })
export class SavedResumeRow {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'user_id', type: 'uuid', unique: true })
  userId: string;

  /** The resume builder answers as JSON. Photos and videos are not included. */
  @Column({ type: 'jsonb' })
  data: Record<string, unknown>;

  /** Copied out of `data` so admins can find resumes by job type later. */
  @Column({ type: 'varchar', length: 120, nullable: true })
  category: string | null;

  @Column({ name: 'position_type', type: 'varchar', length: 120, nullable: true })
  positionType: string | null;

  /** ISO country code such as "US", or null; copied out of `data` for the admin globe. */
  @Column({ type: 'varchar', length: 2, nullable: true })
  country: string | null;

  /** US state code, or null; copied out of `data` for the admin US map. */
  @Column({ type: 'varchar', length: 16, nullable: true })
  state: string | null;

  /** Where the profile photo is in Supabase Storage (bucket `resume-photos`), if saved. */
  @Column({ name: 'photo_path', type: 'varchar', length: 255, nullable: true })
  photoPath: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
