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
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { TalentPoolDetail, TalentPoolList } from '@bluerise/shared-types';
import type { Response } from 'express';

import { AdminGuard } from '../auth/admin.guard';
import { CurrentUser, SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import type { AuthUser } from '../auth/supabase-auth.service';
import { EmployerGuard } from '../employers/employer.guard';
import { ListTalentPoolDto } from './dto/list-talent-pool.dto';
import { type TalentPoolResume, TalentPoolService } from './talent-pool.service';

/** Sends a resume file as a download, with a safe file name. */
function sendResume(response: Response, file: TalentPoolResume): void {
  const name = file.fileName.replace(/[^\w.\- ]+/g, '_').slice(0, 120) || 'resume';
  response
    .status(HttpStatus.OK)
    .type(file.contentType)
    .setHeader('Content-Disposition', `attachment; filename="${name}"`)
    .setHeader('Cache-Control', 'private, no-store')
    .setHeader('X-Content-Type-Options', 'nosniff')
    .send(file.data);
}

/** Admin only: talent pool sign-ups. */
@ApiTags('Admin')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Not logged in, or the session has expired.' })
@ApiForbiddenResponse({ description: 'Logged in, but not a BlueRise admin.' })
@UseGuards(SupabaseAuthGuard, AdminGuard)
@Controller({ path: 'admin/talent-pool', version: '1' })
export class AdminTalentPoolController {
  constructor(private readonly talentPool: TalentPoolService) {}

  @Get()
  @ApiOperation({ summary: 'Talent pool sign-ups, newest first (admin only)' })
  @ApiOkResponse({ description: '{ items, total }' })
  list(@Query() query: ListTalentPoolDto): Promise<TalentPoolList> {
    return this.talentPool.list(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'One talent pool sign-up (admin only)' })
  @ApiNotFoundResponse({ description: 'No such sign-up.' })
  find(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() admin: AuthUser,
  ): Promise<TalentPoolDetail> {
    return this.talentPool.find(id, `Admin ${admin.id}`);
  }

  @Get(':id/resume')
  @ApiOperation({ summary: 'Download the resume file of one sign-up (admin only)' })
  @ApiNotFoundResponse({ description: 'No such sign-up, or no file was sent.' })
  async resume(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() admin: AuthUser,
    @Res() response: Response,
  ): Promise<void> {
    sendResume(response, await this.talentPool.resume(id, `Admin ${admin.id}`));
  }
}

/**
 * Employers: every talent pool sign-up. On the form each person agreed that BlueRise may
 * share their details and resume with employers.
 */
@ApiTags('Employer')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Not logged in, or the session has expired.' })
@ApiForbiddenResponse({ description: 'Logged in, but not an employer account.' })
@UseGuards(SupabaseAuthGuard, EmployerGuard)
@Controller({ path: 'employer/talent-pool', version: '1' })
export class EmployerTalentPoolController {
  constructor(private readonly talentPool: TalentPoolService) {}

  @Get()
  @ApiOperation({ summary: 'Talent pool sign-ups, newest first' })
  @ApiOkResponse({ description: '{ items, total }' })
  list(@Query() query: ListTalentPoolDto): Promise<TalentPoolList> {
    return this.talentPool.list(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'One talent pool sign-up' })
  @ApiNotFoundResponse({ description: 'No such sign-up.' })
  find(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() employer: AuthUser,
  ): Promise<TalentPoolDetail> {
    return this.talentPool.find(id, `Employer ${employer.id}`);
  }

  @Get(':id/resume')
  @ApiOperation({ summary: 'Download the resume file of one sign-up' })
  @ApiNotFoundResponse({ description: 'No such sign-up, or no file was sent.' })
  async resume(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() employer: AuthUser,
    @Res() response: Response,
  ): Promise<void> {
    sendResume(response, await this.talentPool.resume(id, `Employer ${employer.id}`));
  }
}
