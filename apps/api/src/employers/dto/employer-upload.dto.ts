import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UPLOAD_PAGE_MAX } from '@bluerise/shared-types';
import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

import { ParseResumeDto } from '../../resume-parser/resume-parser.controller';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || undefined : value;

/** One resume: its file name and the text the browser pulled out of it. */
export class UploadResumeDto extends ParseResumeDto {
  @ApiProperty({ maxLength: 255, example: 'maria-lopez.pdf' })
  @IsString()
  @MaxLength(255)
  @Matches(/\S/, { message: 'fileName cannot be blank' })
  fileName: string;
}

export class ListUploadsDto {
  @ApiPropertyOptional({
    description: 'Name, email, title, city or file name contains this.',
  })
  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @ApiPropertyOptional({ default: 25, maximum: UPLOAD_PAGE_MAX })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(UPLOAD_PAGE_MAX)
  limit?: number;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100_000)
  offset?: number;
}

export class AdminListUploadsDto extends ListUploadsDto {
  @ApiPropertyOptional({
    description: 'Only this company (an ID from /admin/companies).',
  })
  @IsOptional()
  @IsUUID()
  company?: string;
}
