import { ApiProperty } from '@nestjs/swagger';
import type { SaveResumeRequest } from '@bluerise/shared-types';
import { IsObject } from 'class-validator';

export class SaveResumeDto implements SaveResumeRequest {
  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description:
      'The resume builder answers (name, job preferences, work, education, skills...). Photos and videos are not included.',
  })
  @IsObject()
  resume: Record<string, unknown>;
}
