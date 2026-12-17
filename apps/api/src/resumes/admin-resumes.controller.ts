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
import type {
  AdminResumeDetail,
  AdminResumeList,
  AdminStateCounts,
} from '@bluerise/shared-types';
import type { Response } from 'express';

import { AdminGuard } from '../auth/admin.guard';
import { CurrentUser, SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import type { AuthUser } from '../auth/supabase-auth.service';
import { AdminStateCountsDto, ListAdminResumesDto } from './dto/list-admin-resumes.dto';
import { AdminResumesService } from './admin-resumes.service';

@ApiTags('Admin')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Not logged in, or the session has expired.' })
@ApiForbiddenResponse({ description: 'Logged in, but not a BlueRise admin.' })
@UseGuards(SupabaseAuthGuard, AdminGuard)
@Controller({ path: 'admin/resumes', version: '1' })
export class AdminResumesController {
  constructor(private readonly adminResumes: AdminResumesService) {}

  @Get()
  @ApiOperation({ summary: 'List saved resumes, newest first (admin only)' })
  @ApiOkResponse({ description: '{ items, total }' })
  list(@Query() query: ListAdminResumesDto): Promise<AdminResumeList> {
    return this.adminResumes.list(query);
  }

  // Declared before ':id' so "states" is not read as a resume ID.
  @Get('states')
  @ApiOperation({ summary: 'Number of saved resumes per US state (admin only)' })
  @ApiOkResponse({
    description: '{ states: [{ state, count }], outsideUs, noState, total }',
  })
  stateCounts(@Query() query: AdminStateCountsDto): Promise<AdminStateCounts> {
    return this.adminResumes.stateCounts(query.category);
  }

  @Get(':id')
  @ApiOperation({ summary: 'One saved resume (admin only)' })
  @ApiNotFoundResponse({ description: 'No such resume.' })
  find(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() admin: AuthUser,
  ): Promise<AdminResumeDetail> {
    return this.adminResumes.find(id, admin.id);
  }

  @Get(':id/photo')
  @ApiOperation({ summary: 'The photo of one saved resume (admin only)' })
  @ApiProduces('image/jpeg', 'image/png')
  @ApiNotFoundResponse({ description: 'No photo is saved.' })
  async findPhoto(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Res() response: Response,
  ): Promise<void> {
    const photo = await this.adminResumes.findPhoto(id);
    response
      .status(HttpStatus.OK)
      .type(photo.contentType)
      .setHeader('Cache-Control', 'private, no-store')
      .send(photo.data);
  }
}
