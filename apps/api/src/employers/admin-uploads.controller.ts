import { Controller, Get, Param, ParseUUIDPipe, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type {
  AdminCompany,
  AdminUploadDetail,
  AdminUploadList,
} from '@bluerise/shared-types';

import { AdminGuard } from '../auth/admin.guard';
import { CurrentUser, SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import type { AuthUser } from '../auth/supabase-auth.service';
import { AdminListUploadsDto } from './dto/employer-upload.dto';
import { EmployerUploadsService } from './employer-uploads.service';

/** Admin only: resumes employers uploaded, and the companies. */
@ApiTags('Admin')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Not logged in, or the session has expired.' })
@ApiForbiddenResponse({ description: 'Logged in, but not a BlueRise admin.' })
@UseGuards(SupabaseAuthGuard, AdminGuard)
@Controller({ path: 'admin', version: '1' })
export class AdminUploadsController {
  constructor(private readonly uploads: EmployerUploadsService) {}

  @Get('uploads')
  @ApiOperation({ summary: 'Resumes employers uploaded, newest first (admin only)' })
  @ApiOkResponse({ description: '{ items, total }' })
  list(@Query() query: AdminListUploadsDto): Promise<AdminUploadList> {
    return this.uploads.adminList(query);
  }

  @Get('uploads/:id')
  @ApiOperation({ summary: 'One uploaded resume (admin only)' })
  @ApiNotFoundResponse({ description: 'No such resume.' })
  find(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() admin: AuthUser,
  ): Promise<AdminUploadDetail> {
    return this.uploads.adminFind(id, admin.id);
  }

  @Get('companies')
  @ApiOperation({
    summary: 'Every employer company, with its number of uploads (admin only)',
  })
  companies(): Promise<AdminCompany[]> {
    return this.uploads.companies();
  }
}
