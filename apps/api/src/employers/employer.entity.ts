import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

/** One company profile per employer account (`owner_user_id` is their Supabase user ID). */
@Entity({ name: 'employers' })
export class EmployerRow {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'owner_user_id', type: 'uuid', unique: true })
  ownerUserId: string;

  /** Random, e.g. BR-7K3Q9M. Workers type it in to join. */
  @Column({ name: 'company_code', type: 'varchar', length: 16, unique: true })
  companyCode: string;

  @Column({ name: 'company_name', type: 'varchar', length: 120 })
  companyName: string;

  @Column({ type: 'varchar', length: 120, nullable: true })
  industry: string | null;

  @Column({ name: 'company_size', type: 'varchar', length: 16, nullable: true })
  companySize: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  website: string | null;

  @Column({ name: 'phone_country', type: 'varchar', length: 2, nullable: true })
  phoneCountry: string | null;

  @Column({ type: 'varchar', length: 32, nullable: true })
  phone: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  city: string | null;

  @Column({ type: 'varchar', length: 2, nullable: true })
  state: string | null;

  @Column({ type: 'varchar', length: 1000, nullable: true })
  about: string | null;

  /**
   * From the owner's verified login email, never typed in. Null for free email providers
   * (gmail.com...) or when another company already has the domain.
   */
  @Column({
    name: 'email_domain',
    type: 'varchar',
    length: 253,
    nullable: true,
    unique: true,
  })
  emailDomain: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
