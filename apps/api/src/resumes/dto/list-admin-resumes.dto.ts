import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  ADMIN_COMPANY_FILTERS,
  ADMIN_RESUME_PAGE_MAX,
  type AdminCompanyFilter,
} from '@bluerise/shared-types';
import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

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
    enum: ADMIN_COMPANY_FILTERS,
    description: '`any`: approved workers of some company. `none`: everyone else.',
  })
  @IsOptional()
  @IsIn(ADMIN_COMPANY_FILTERS)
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
