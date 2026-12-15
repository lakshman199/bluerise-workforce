import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { ResumePitch } from '@bluerise/shared-types';

import { CreateResumePitchDto } from './dto/create-resume-pitch.dto';
import { ResumePitchService } from './resume-pitch.service';

class ResumePitchDto implements ResumePitch {
  @ApiProperty({ example: 'Hi, I’m Daniel, a shift supervisor…' })
  script: string;

  @ApiProperty({ example: 212 })
  words: number;

  @ApiProperty({ example: 'claude-opus-5-5' })
  aiModel: string;
}

@ApiTags('Resume builder')
@Controller({ path: 'resume-pitch', version: '1' })
export class ResumePitchController {
  constructor(private readonly pitches: ResumePitchService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  // Each call costs money, so the limit is tighter than the API default.
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Write a 90-second video pitch from resume builder details',
    description:
      'Sends the details to Claude (Anthropic) and returns the script. Nothing is stored. Returns 503 when ANTHROPIC_API_KEY is not configured.',
  })
  @ApiOkResponse({ type: ResumePitchDto })
  @ApiServiceUnavailableResponse({ description: 'AI pitch writing is not switched on.' })
  create(@Body() body: CreateResumePitchDto): Promise<ResumePitch> {
    return this.pitches.write(body.details);
  }
}
