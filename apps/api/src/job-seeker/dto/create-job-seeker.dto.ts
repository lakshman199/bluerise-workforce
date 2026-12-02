import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  type CreateJobSeekerRequest,
  JOB_SEEKER_CERTIFICATIONS,
  JOB_SEEKER_DAYS,
  JOB_SEEKER_JOB_TYPES,
  JOB_SEEKER_ROLES,
  JOB_SEEKER_SHIFTS,
  JOB_SEEKER_TRAVEL_MILES,
  JOB_SEEKER_WORK_STATUSES,
  type JobSeekerCertification,
  type JobSeekerDay,
  type JobSeekerJobType,
  type JobSeekerRole,
  type JobSeekerShift,
  type JobSeekerTravelMiles,
  type JobSeekerWorkStatus,
} from '@bluerise/shared-types';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  Equals,
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

const PHONE_PATTERN = /^[+\d().\-\s]{7,32}$/;
const ZIP_PATTERN = /^\d{5}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const values = <T extends { value: unknown }>(list: readonly T[]) =>
  list.map((o) => o.value);

function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

function trimOptionalString(value: unknown): unknown {
  if (typeof value !== 'string') {
    return value;
  }
  const trimmed = value.trim();
  return trimmed.length === 0 ? undefined : trimmed;
}

function emptyToUndefined(value: unknown): unknown {
  return value === '' || value === null ? undefined : value;
}

export class CreateJobSeekerDto implements CreateJobSeekerRequest {
  @ApiProperty({ example: 'Maria', maxLength: 80 })
  @Transform(({ value }) => trimString(value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  firstName: string;

  @ApiProperty({ example: 'Lopez', maxLength: 80 })
  @Transform(({ value }) => trimString(value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  lastName: string;

  @ApiProperty({ example: '+1 201 555 0147', maxLength: 32 })
  @Transform(({ value }) => trimString(value))
  @IsString()
  @MaxLength(32)
  @Matches(PHONE_PATTERN, { message: 'phone must use digits, spaces, or + ( ) - .' })
  phone: string;

  @ApiPropertyOptional({ example: 'maria@example.com', maxLength: 254 })
  @Transform(({ value }) => trimOptionalString(value))
  @IsOptional()
  @IsEmail()
  @MaxLength(254)
  email?: string;

  @ApiProperty({ example: '07306' })
  @Transform(({ value }) => trimString(value))
  @IsString()
  @Matches(ZIP_PATTERN, { message: 'zip must be a 5-digit ZIP code' })
  zip: string;

  @ApiProperty({ enum: values(JOB_SEEKER_WORK_STATUSES) })
  @IsIn(values(JOB_SEEKER_WORK_STATUSES))
  workStatus: JobSeekerWorkStatus;

  @ApiProperty({ enum: values(JOB_SEEKER_ROLES), isArray: true })
  @IsArray()
  @ArrayNotEmpty({ message: 'choose at least one job you can do' })
  @ArrayMaxSize(JOB_SEEKER_ROLES.length)
  @ArrayUnique()
  @IsIn(values(JOB_SEEKER_ROLES), { each: true })
  roles: JobSeekerRole[];

  @ApiPropertyOptional({ maxLength: 80 })
  @Transform(({ value }) => trimOptionalString(value))
  @ValidateIf(
    (o: CreateJobSeekerDto) => Array.isArray(o.roles) && o.roles.includes('other'),
  )
  @IsString({ message: 'describe the other work you can do' })
  @IsNotEmpty({ message: 'describe the other work you can do' })
  @MaxLength(80)
  roleOther?: string;

  @ApiPropertyOptional({ minimum: 0, maximum: 60 })
  @Transform(({ value }) => emptyToUndefined(value))
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(0)
  @Max(60)
  experienceYears?: number;

  @ApiPropertyOptional({ minimum: 0, maximum: 500 })
  @Transform(({ value }) => emptyToUndefined(value))
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(500)
  expectedHourlyPay?: number;

  @ApiProperty({ enum: values(JOB_SEEKER_CERTIFICATIONS), isArray: true })
  @IsArray()
  @ArrayMaxSize(JOB_SEEKER_CERTIFICATIONS.length)
  @ArrayUnique()
  @IsIn(values(JOB_SEEKER_CERTIFICATIONS), { each: true })
  certifications: JobSeekerCertification[];

  @ApiPropertyOptional({ maxLength: 100 })
  @Transform(({ value }) => trimOptionalString(value))
  @IsOptional()
  @IsString()
  @MaxLength(100)
  certificationOther?: string;

  @ApiPropertyOptional({ example: 'English, Spanish', maxLength: 100 })
  @Transform(({ value }) => trimOptionalString(value))
  @IsOptional()
  @IsString()
  @MaxLength(100)
  languages?: string;

  @ApiProperty({ enum: values(JOB_SEEKER_DAYS), isArray: true })
  @IsArray()
  @ArrayNotEmpty({ message: 'choose the days you can work' })
  @ArrayMaxSize(JOB_SEEKER_DAYS.length)
  @ArrayUnique()
  @IsIn(values(JOB_SEEKER_DAYS), { each: true })
  days: JobSeekerDay[];

  @ApiProperty({ enum: values(JOB_SEEKER_SHIFTS), isArray: true })
  @IsArray()
  @ArrayNotEmpty({ message: 'choose the shifts you can work' })
  @ArrayMaxSize(JOB_SEEKER_SHIFTS.length)
  @ArrayUnique()
  @IsIn(values(JOB_SEEKER_SHIFTS), { each: true })
  shifts: JobSeekerShift[];

  @ApiProperty({ enum: values(JOB_SEEKER_JOB_TYPES) })
  @IsIn(values(JOB_SEEKER_JOB_TYPES))
  jobType: JobSeekerJobType;

  @ApiPropertyOptional({ example: '2027-01-15', description: 'YYYY-MM-DD' })
  @Transform(({ value }) => trimOptionalString(value))
  @IsOptional()
  @Matches(DATE_PATTERN, { message: 'earliestStart must be a date (YYYY-MM-DD)' })
  earliestStart?: string;

  @ApiPropertyOptional({ enum: values(JOB_SEEKER_TRAVEL_MILES) })
  @Transform(({ value }) => emptyToUndefined(value))
  @IsOptional()
  @IsIn(values(JOB_SEEKER_TRAVEL_MILES))
  travelMiles?: JobSeekerTravelMiles;

  @ApiPropertyOptional()
  @Transform(({ value }) => emptyToUndefined(value))
  @IsOptional()
  @IsBoolean()
  hasCar?: boolean;

  @ApiProperty({ description: 'Authorized to work in the U.S.' })
  @IsBoolean({ message: 'answer whether you are authorized to work in the U.S.' })
  workAuthorized: boolean;

  @ApiProperty({ example: true })
  @IsBoolean()
  @Equals(true, { message: 'consent must be accepted' })
  consent: boolean;
}
