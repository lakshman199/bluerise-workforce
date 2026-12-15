import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Put,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiPropertyOptional,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { SavedResume } from '@bluerise/shared-types';

import { CurrentUser, SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import type { AuthUser } from '../auth/supabase-auth.service';
import { SaveResumeDto } from './dto/save-resume.dto';
import { ResumesService } from './resumes.service';

class SavedResumeDto implements SavedResume {
  @ApiProperty({ type: 'object', additionalProperties: true })
  resume: Record<string, unknown>;

  @ApiProperty({ example: '2026-12-15T18:30:00.000Z' })
  updatedAt: string;
}

class MaybeSavedResumeDto {
  @ApiPropertyOptional({ type: SavedResumeDto, nullable: true })
  data: SavedResumeDto | null;
}

@ApiTags('Resume builder')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Not logged in, or the session has expired.' })
@ApiServiceUnavailableResponse({ description: 'Supabase Auth is not configured.' })
@UseGuards(SupabaseAuthGuard)
@Controller({ path: 'resumes/me', version: '1' })
export class ResumesController {
  constructor(private readonly resumes: ResumesService) {}

  @Get()
  @ApiOperation({
    summary: 'Load my saved resume',
    description: 'Answers `{ "data": null }` when nothing has been saved yet.',
  })
  @ApiOkResponse({ type: MaybeSavedResumeDto })
  find(@CurrentUser() user: AuthUser): Promise<SavedResume | null> {
    return this.resumes.find(user.id);
  }

  @Put()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Save my resume (replaces the saved copy)' })
  @ApiOkResponse({ type: SavedResumeDto })
  save(@CurrentUser() user: AuthUser, @Body() body: SaveResumeDto): Promise<SavedResume> {
    return this.resumes.save(user.id, body.resume);
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete my saved resume' })
  @ApiNoContentResponse({ description: 'Deleted, or there was nothing to delete.' })
  async remove(@CurrentUser() user: AuthUser): Promise<void> {
    await this.resumes.remove(user.id);
  }
}
