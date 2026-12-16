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
import type { StaffResumeDetail, StaffResumeList } from '@bluerise/shared-types';
import type { Response } from 'express';

import { StaffGuard } from '../auth/staff.guard';
import { CurrentUser, SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import type { AuthUser } from '../auth/supabase-auth.service';
import { ListStaffResumesDto } from './dto/list-staff-resumes.dto';
import { StaffResumesService } from './staff-resumes.service';

@ApiTags('Staff')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Not logged in, or the session has expired.' })
@ApiForbiddenResponse({ description: 'Logged in, but not BlueRise staff.' })
@UseGuards(SupabaseAuthGuard, StaffGuard)
@Controller({ path: 'staff/resumes', version: '1' })
export class StaffResumesController {
  constructor(private readonly staffResumes: StaffResumesService) {}

  @Get()
  @ApiOperation({ summary: 'List saved resumes, newest first (staff only)' })
  @ApiOkResponse({ description: '{ items, total }' })
  list(@Query() query: ListStaffResumesDto): Promise<StaffResumeList> {
    return this.staffResumes.list(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'One saved resume (staff only)' })
  @ApiNotFoundResponse({ description: 'No such resume.' })
  find(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() staff: AuthUser,
  ): Promise<StaffResumeDetail> {
    return this.staffResumes.find(id, staff.id);
  }

  @Get(':id/photo')
  @ApiOperation({ summary: 'The photo of one saved resume (staff only)' })
  @ApiProduces('image/jpeg', 'image/png')
  @ApiNotFoundResponse({ description: 'No photo is saved.' })
  async findPhoto(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Res() response: Response,
  ): Promise<void> {
    const photo = await this.staffResumes.findPhoto(id);
    response
      .status(HttpStatus.OK)
      .type(photo.contentType)
      .setHeader('Cache-Control', 'private, no-store')
      .send(photo.data);
  }
}
