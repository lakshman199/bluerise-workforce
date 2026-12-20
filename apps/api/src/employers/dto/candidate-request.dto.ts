import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  CANDIDATE_NOTE_MAX,
  CANDIDATE_REQUEST_STATUSES,
  type CandidateRequestStatus,
} from '@bluerise/shared-types';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class CandidateRequestDto {
  @ApiPropertyOptional({
    maxLength: CANDIDATE_NOTE_MAX,
    description: 'The job, start date, pay or anything BlueRise should know.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(CANDIDATE_NOTE_MAX)
  note?: string;
}

export class UpdateCandidateRequestDto {
  @ApiProperty({ enum: CANDIDATE_REQUEST_STATUSES })
  @IsIn(CANDIDATE_REQUEST_STATUSES)
  status: CandidateRequestStatus;
}

export class ListCandidateRequestsDto {
  @ApiPropertyOptional({ enum: CANDIDATE_REQUEST_STATUSES })
  @IsOptional()
  @IsIn(CANDIDATE_REQUEST_STATUSES)
  status?: CandidateRequestStatus;

  @ApiPropertyOptional({ default: 25, maximum: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100_000)
  offset?: number;
}
