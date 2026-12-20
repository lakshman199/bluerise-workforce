import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  ADMIN_COMPANY_FILTERS,
  ADMIN_RESUME_PAGE_MAX,
  type AdminCompanyFilter,
} from '@bluerise/shared-types';
import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const COMPANY_FILTER = new RegExp(
  `^(?:${ADMIN_COMPANY_FILTERS.join('|')}|${UUID})$`,
  'i',
);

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
      '`any`: approved workers of some company. `none`: everyone else. A company ID: ' +
      'approved workers of that company.',
  })
  @IsOptional()
  @Matches(COMPANY_FILTER, { message: 'company must be any, none or a company ID' })
  company?: AdminCompanyFilter;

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
