import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  type CreateJobSeekerRequest,
  JOB_SEEKER_PREFIXES,
  type JobSeekerPrefix,
  validPostalCode,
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
  IsPhoneNumber,
  ValidateBy,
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
  @ApiPropertyOptional({ maxLength: 5 })
  @Transform(({ value }) => trimOptionalString(value))
  @IsOptional()
  @IsString()
  @MaxLength(5)
  @IsIn(JOB_SEEKER_PREFIXES)
  titlePrefix?: JobSeekerPrefix;

  @ApiPropertyOptional({ maxLength: 80 })
  @Transform(({ value }) => trimOptionalString(value))
  @IsOptional()
  @IsString()
  @MaxLength(80)
  middleName?: string;

  @ApiPropertyOptional({ maxLength: 80 })
  @Transform(({ value }) => trimOptionalString(value))
  @IsOptional()
  @IsString()
  @MaxLength(80)
  preferredName?: string;

  @ApiProperty({ maxLength: 160 })
  @Transform(({ value }) => trimString(value))
  @IsNotEmpty()
  @IsString()
  @MaxLength(160)
  addressLine1: string;

  @ApiPropertyOptional({ maxLength: 160 })
  @Transform(({ value }) => trimOptionalString(value))
  @IsOptional()
  @IsString()
  @MaxLength(160)
  addressLine2?: string;

  @ApiProperty({ maxLength: 100 })
  @Transform(({ value }) => trimString(value))
  @IsNotEmpty()
  @IsString()
  @MaxLength(100)
  city: string;

  @ApiProperty({ maxLength: 100 })
  @Transform(({ value }) => trimString(value))
  @IsNotEmpty()
  @IsString()
  @MaxLength(100)
  stateProvince: string;

  @ApiProperty({ maxLength: 100 })
  @Transform(({ value }) => trimString(value))
  @IsNotEmpty()
  @IsString()
  @MaxLength(100)
  country: string;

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

  @ApiProperty({ example: '+12015550147' })
  @Transform(({ value }) => trimString(value))
  @IsString()
  @Matches(/^\+[1-9]\d{6,14}$/)
  @IsPhoneNumber()
  phone: string;

  @ApiProperty({ maxLength: 254 })
  @Transform(({ value }) => trimString(value))
  @IsEmail()
  @MaxLength(254)
  email: string;

  @ApiProperty({ maxLength: 20 })
  @Transform(({ value }) => trimString(value))
  @IsString()
  @MaxLength(20)
  @ValidateBy({
    name: 'postalCode',
    validator: {
      validate: (value: unknown, args) =>
        validPostalCode(value, (args?.object as CreateJobSeekerDto).country),
      defaultMessage: () => 'postalCode must be valid for the selected country',
    },
  })
  postalCode: string;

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

  @ApiPropertyOptional({ enum: values(JOB_SEEKER_CERTIFICATIONS), isArray: true })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(JOB_SEEKER_CERTIFICATIONS.length)
  @ArrayUnique()
  @IsIn(values(JOB_SEEKER_CERTIFICATIONS), { each: true })
  certifications?: JobSeekerCertification[];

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

  @ApiPropertyOptional({ enum: values(JOB_SEEKER_DAYS), isArray: true })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(JOB_SEEKER_DAYS.length)
  @ArrayUnique()
  @IsIn(values(JOB_SEEKER_DAYS), { each: true })
  days?: JobSeekerDay[];

  @ApiPropertyOptional({ enum: values(JOB_SEEKER_SHIFTS), isArray: true })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(JOB_SEEKER_SHIFTS.length)
  @ArrayUnique()
  @IsIn(values(JOB_SEEKER_SHIFTS), { each: true })
  shifts?: JobSeekerShift[];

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
