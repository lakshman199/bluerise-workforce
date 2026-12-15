import { ApiProperty } from '@nestjs/swagger';
import {
  RESUME_PITCH_DETAILS_MAX,
  type ResumePitchRequest,
} from '@bluerise/shared-types';
import { Transform } from 'class-transformer';
import { Equals, IsBoolean, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateResumePitchDto implements ResumePitchRequest {
  @ApiProperty({
    description:
      'Plain-text summary of the resume builder (sections 1 to 8), without email, phone, links or references.',
    minLength: 20,
    maxLength: RESUME_PITCH_DETAILS_MAX,
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(20)
  @MaxLength(RESUME_PITCH_DETAILS_MAX)
  details: string;

  @ApiProperty({
    example: true,
    description: 'The job seeker agreed to send these details to the AI service.',
  })
  @IsBoolean()
  @Equals(true, { message: 'consent must be accepted' })
  consent: boolean;
}
