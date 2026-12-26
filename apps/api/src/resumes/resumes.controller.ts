import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Put,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiConsumes,
  ApiNotFoundResponse,
  ApiProduces,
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
import {
  type EmployerSharedResume,
  RESUME_PHOTO_MAX_BYTES,
  type SavedResume,
} from '@bluerise/shared-types';
import type { Response } from 'express';

import { CurrentUser, SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import type { AuthUser } from '../auth/supabase-auth.service';
import { SaveResumeDto } from './dto/save-resume.dto';
import { ResumesService } from './resumes.service';

class SavedResumeDto implements SavedResume {
  @ApiProperty({ type: 'object', additionalProperties: true })
  resume: Record<string, unknown>;

  @ApiProperty({ example: '2026-12-15T18:30:00.000Z' })
  updatedAt: string;

  @ApiProperty({ example: true, description: 'Load it from /resumes/me/photo.' })
  hasPhoto: boolean;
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
    return this.resumes.find(user);
  }

  @Get('from-employer')
  @ApiOperation({
    summary: 'The newest resume an employer uploaded with my verified email',
    description:
      'For the resume builder to start from. Answers `{ "data": null }` when there is none or the login email is not verified yet.',
  })
  @ApiOkResponse({ description: '{ company, uploadedAt, text, parsed } or null' })
  fromEmployer(@CurrentUser() user: AuthUser): Promise<EmployerSharedResume | null> {
    return this.resumes.fromEmployer(user);
  }

  @Put()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Save my resume (replaces the saved copy)' })
  @ApiOkResponse({ type: SavedResumeDto })
  save(@CurrentUser() user: AuthUser, @Body() body: SaveResumeDto): Promise<SavedResume> {
    return this.resumes.save(user, body.resume);
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete my saved resume and its photo' })
  @ApiNoContentResponse({ description: 'Deleted, or there was nothing to delete.' })
  async remove(@CurrentUser() user: AuthUser): Promise<void> {
    await this.resumes.remove(user.id);
  }

  @Put('photo')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @UseInterceptors(
    // Kept in memory only; the API passes it straight on to Supabase Storage.
    FileInterceptor('photo', {
      // busboy stops at `parts`, so 2 allows exactly one file and nothing else.
      limits: { fileSize: RESUME_PHOTO_MAX_BYTES, files: 1, fields: 0, parts: 2 },
    }),
  )
  @ApiOperation({
    summary: 'Save my profile photo (replaces the saved one)',
    description:
      'multipart/form-data with a `photo` file (JPG or PNG, up to 2 MB). Save the resume first. Returns 503 when SUPABASE_SECRET_KEY is not configured.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['photo'],
      properties: { photo: { type: 'string', format: 'binary' } },
    },
  })
  @ApiNoContentResponse({ description: 'Saved.' })
  @ApiConflictResponse({ description: 'There is no saved resume yet.' })
  async savePhoto(
    @CurrentUser() user: AuthUser,
    @UploadedFile() file: { buffer: Buffer } | undefined,
  ): Promise<void> {
    await this.resumes.savePhoto(user.id, file?.buffer);
  }

  @Get('photo')
  @ApiOperation({ summary: 'Load my saved profile photo (the image itself)' })
  @ApiProduces('image/jpeg', 'image/png')
  @ApiOkResponse({ description: 'The photo.' })
  @ApiNotFoundResponse({ description: 'No photo is saved.' })
  async findPhoto(
    @CurrentUser() user: AuthUser,
    @Res() response: Response,
  ): Promise<void> {
    const photo = await this.resumes.findPhoto(user.id);
    response
      .status(HttpStatus.OK)
      .type(photo.contentType)
      .setHeader('Cache-Control', 'private, no-store')
      .send(photo.data);
  }

  @Delete('photo')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete my saved profile photo' })
  @ApiNoContentResponse({ description: 'Deleted, or there was no photo.' })
  async removePhoto(@CurrentUser() user: AuthUser): Promise<void> {
    await this.resumes.removePhoto(user.id);
  }
}
