import {
  Controller,
  Get,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AdminResumeDetail, AdminResumeList } from '@bluerise/shared-types';
import type { Response } from 'express';

import { CurrentUser, SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import type { AuthUser } from '../auth/supabase-auth.service';
import { EmployerGuard } from '../employers/employer.guard';
import { AdminResumesService } from './admin-resumes.service';
import { ListAdminResumesDto } from './dto/list-admin-resumes.dto';

/**
 * Employers: every resume job seekers saved in the resume builder, in full. The builder
 * tells job seekers that employers on BlueRise can see their saved resume.
 */
@ApiTags('Employer')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Not logged in, or the session has expired.' })
@ApiForbiddenResponse({ description: 'Logged in, but not an employer account.' })
@UseGuards(SupabaseAuthGuard, EmployerGuard)
@Controller({ path: 'employer/job-seekers', version: '1' })
export class EmployerJobSeekersController {
  constructor(private readonly resumes: AdminResumesService) {}

  @Get()
  @ApiOperation({ summary: 'Saved job seeker resumes, newest first' })
  @ApiOkResponse({ description: '{ items, total }' })
  list(@Query() query: ListAdminResumesDto): Promise<AdminResumeList> {
    return this.resumes.list(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'One saved job seeker resume' })
  @ApiNotFoundResponse({ description: 'No such resume.' })
  find(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() employer: AuthUser,
  ): Promise<AdminResumeDetail> {
    return this.resumes.find(id, `Employer ${employer.id}`);
  }

  @Get(':id/photo')
  @ApiOperation({ summary: 'The photo of one saved job seeker resume' })
  @ApiProduces('image/jpeg', 'image/png')
  @ApiNotFoundResponse({ description: 'No photo is saved.' })
  async findPhoto(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Res() response: Response,
  ): Promise<void> {
    const photo = await this.resumes.findPhoto(id);
    response
      .status(HttpStatus.OK)
      .type(photo.contentType)
      .setHeader('Cache-Control', 'private, no-store')
      .send(photo.data);
  }
}
