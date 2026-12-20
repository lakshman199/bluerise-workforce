import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ADMIN_RESUME_PAGE_MAX,
  COUNTRY_CODES,
  NO_COUNTRY,
  NO_STATE,
  US_STATES,
} from '@bluerise/shared-types';
import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

/** What the state filter accepts: a US state code, or NONE for US resumes with no state. */
export const STATE_FILTERS: readonly string[] = [
  ...US_STATES.map((s) => s.code),
  NO_STATE,
];

/** What the country filter accepts: a country code, or NONE for no country. */
export const COUNTRY_FILTERS: readonly string[] = [...COUNTRY_CODES, NO_COUNTRY];

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || undefined : value;
const upper = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toUpperCase() || undefined : value;

export class ListAdminResumesDto {
  @ApiPropertyOptional({
    description: 'Name, email, title, category or position contains this.',
  })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @ApiPropertyOptional({ description: 'Exact job category.' })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(120)
  category?: string;

  @ApiPropertyOptional({
    description: 'Country code such as US or IN, or NONE for resumes with no country.',
  })
  @Transform(upper)
  @IsOptional()
  @IsIn(COUNTRY_FILTERS, { message: 'Unknown country.' })
  country?: string;

  @ApiPropertyOptional({
    description: 'US state code such as NJ, or NONE for resumes with no state.',
  })
  @Transform(upper)
  @IsOptional()
  @IsIn(STATE_FILTERS, { message: 'Unknown state.' })
  state?: string;

  @ApiPropertyOptional({ description: 'City, ignoring upper and lower case.' })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(80)
  city?: string;

  @ApiPropertyOptional({ default: 25, maximum: ADMIN_RESUME_PAGE_MAX })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(ADMIN_RESUME_PAGE_MAX)
  limit?: number;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100_000)
  offset?: number;
}

/** The job category the map's numbers are for. */
export class AdminCountsDto {
  @ApiPropertyOptional({ description: 'Count only resumes in this exact job category.' })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(120)
  category?: string;
}

export class AdminCityCountsDto extends AdminCountsDto {
  @ApiProperty({ description: 'Country code such as IN.' })
  @Transform(upper)
  @IsIn(COUNTRY_CODES, { message: 'Unknown country.' })
  country: string;
}
