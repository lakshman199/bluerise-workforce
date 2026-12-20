import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  COMPANY_ABOUT_MAX,
  COMPANY_NAME_MAX,
  COMPANY_SIZES,
  COMPANY_TEXT_MAX,
  type CompanyCodeRequest,
  type CompanySize,
  type SaveCompanyRequest,
  US_STATES,
  type WorkEmailConfirmRequest,
  type WorkEmailRequest,
} from '@bluerise/shared-types';
import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

const PHONE_PATTERN = /^[+\d().\-\s]{7,32}$/;
const STATE_CODES = US_STATES.map((state) => state.code as string);

export class SaveCompanyDto implements SaveCompanyRequest {
  @ApiProperty({ example: 'Acme Logistics' })
  @IsString()
  @Matches(/\S/, { message: 'Enter your company name.' })
  @MaxLength(COMPANY_NAME_MAX)
  companyName: string;

  @ApiPropertyOptional({ example: 'Warehouse & Logistics', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(COMPANY_TEXT_MAX)
  industry: string | null;

  @ApiPropertyOptional({ enum: COMPANY_SIZES, nullable: true })
  @IsOptional()
  @IsIn(COMPANY_SIZES)
  companySize: CompanySize | null;

  @ApiPropertyOptional({ example: 'acme.com', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  website: string | null;

  @ApiPropertyOptional({ example: 'US', nullable: true })
  @IsOptional()
  @Matches(/^[A-Z]{2}$/, { message: 'Choose a country code.' })
  phoneCountry: string | null;

  @ApiPropertyOptional({ example: '201-555-0148', nullable: true })
  @IsOptional()
  @Matches(PHONE_PATTERN, { message: 'Enter a valid phone number.' })
  phone: string | null;

  @ApiPropertyOptional({ example: 'Newark', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(COMPANY_TEXT_MAX)
  city: string | null;

  @ApiPropertyOptional({ example: 'NJ', nullable: true })
  @IsOptional()
  @IsIn(STATE_CODES, { message: 'Choose a US state.' })
  state: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(COMPANY_ABOUT_MAX)
  about: string | null;
}

export class CompanyCodeDto implements CompanyCodeRequest {
  @ApiProperty({ example: 'BR-7K3Q9M' })
  @IsString()
  @IsNotEmpty({ message: 'Enter the company code.' })
  @MaxLength(32)
  companyCode: string;
}

export class WorkEmailDto extends CompanyCodeDto implements WorkEmailRequest {
  @ApiProperty({ example: 'daniel@acme.com' })
  @IsEmail({}, { message: 'Enter a valid email address.' })
  @MaxLength(254)
  workEmail: string;
}

export class WorkEmailConfirmDto extends WorkEmailDto implements WorkEmailConfirmRequest {
  @ApiProperty({ example: '048213' })
  @Matches(/^\s*\d{6}\s*$/, { message: 'Enter the 6-digit code from the email.' })
  code: string;
}
