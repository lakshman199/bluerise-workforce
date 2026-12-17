import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  ADMIN_RESUME_PAGE_MAX,
  NO_STATE,
  OUTSIDE_US,
  US_STATES,
} from '@bluerise/shared-types';
import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

/** What the state filter accepts: a state code, OUTSIDE_US, or NONE for no state. */
export const STATE_FILTERS: readonly string[] = [
  ...US_STATES.map((s) => s.code),
  OUTSIDE_US,
  NO_STATE,
];

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || undefined : value;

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
    description:
      'US state code such as NJ, OUTSIDE_US, or NONE for resumes with no state.',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() || undefined : value,
  )
  @IsOptional()
  @IsIn(STATE_FILTERS, { message: 'Unknown state.' })
  state?: string;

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

export class AdminStateCountsDto {
  @ApiPropertyOptional({ description: 'Count only resumes in this exact job category.' })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(120)
  category?: string;
}
