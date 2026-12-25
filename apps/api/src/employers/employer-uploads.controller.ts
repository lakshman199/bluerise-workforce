import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadGatewayResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type {
  EmployerUploadDetail,
  EmployerUploadList,
  UploadResumeResult,
} from '@bluerise/shared-types';
import type { Response } from 'express';

import { CurrentUser, SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import type { AuthUser } from '../auth/supabase-auth.service';
import { ListUploadsDto, UploadResumeDto } from './dto/employer-upload.dto';
import { EmployerGuard } from './employer.guard';
import { EmployerUploadsService } from './employer-uploads.service';

/** The logged-in employer's uploaded resumes. */
@ApiTags('Employer')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Not logged in, or the session has expired.' })
@ApiForbiddenResponse({ description: 'Logged in, but not an employer account.' })
@UseGuards(SupabaseAuthGuard, EmployerGuard)
@Controller({ path: 'employer/uploads', version: '1' })
export class EmployerUploadsController {
  constructor(private readonly uploads: EmployerUploadsService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  // A folder is sent one file at a time; this allows about one resume every 2 seconds.
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Upload one resume (its text) for one of my people',
    description:
      'Gemini reads the text. A resume with the same email as an earlier upload replaces it. The person on the resume is emailed once, with a link to set up their BlueRise profile, when sending email is switched on.',
  })
  @ApiServiceUnavailableResponse({ description: 'Resume reading is switched off.' })
  @ApiBadGatewayResponse({ description: 'Resume reading failed for this file.' })
  upload(
    @CurrentUser() user: AuthUser,
    @Body() body: UploadResumeDto,
  ): Promise<UploadResumeResult> {
    return this.uploads.upload(user, body.fileName, body.text);
  }

  @Get()
  @ApiOperation({ summary: 'My uploaded resumes, newest first' })
  @ApiOkResponse({ description: '{ items, total }' })
  list(
    @CurrentUser() user: AuthUser,
    @Query() query: ListUploadsDto,
  ): Promise<EmployerUploadList> {
    return this.uploads.list(user, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'One of my uploaded resumes' })
  @ApiNotFoundResponse({ description: 'Not one of my uploads.' })
  find(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<EmployerUploadDetail> {
    return this.uploads.find(user, id);
  }

  @Get(':id/photo')
  @ApiOperation({
    summary: 'The profile photo the person saved on their own BlueRise resume',
  })
  @ApiProduces('image/jpeg', 'image/png')
  @ApiOkResponse({ description: 'The photo.' })
  @ApiNotFoundResponse({ description: 'Not one of my uploads, or no photo saved.' })
  async photo(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Res() response: Response,
  ): Promise<void> {
    const photo = await this.uploads.photo(user, id);
    response
      .status(HttpStatus.OK)
      .type(photo.contentType)
      .setHeader('Cache-Control', 'private, no-store')
      .send(photo.data);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete one of my uploaded resumes' })
  @ApiNoContentResponse({ description: 'Deleted.' })
  @ApiNotFoundResponse({ description: 'Not one of my uploads.' })
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<void> {
    await this.uploads.remove(user, id);
  }
}
