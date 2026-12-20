import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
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
import type {
  AdminCandidateRequest,
  AdminCandidateRequestList,
  AdminCompany,
} from '@bluerise/shared-types';

import { AdminGuard } from '../auth/admin.guard';
import { CurrentUser, SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import type { AuthUser } from '../auth/supabase-auth.service';
import {
  ListCandidateRequestsDto,
  UpdateCandidateRequestDto,
} from './dto/candidate-request.dto';
import { AdminEmployersService } from './admin-employers.service';

@ApiTags('Admin')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Not logged in, or the session has expired.' })
@ApiForbiddenResponse({ description: 'Logged in, but not a BlueRise admin.' })
@UseGuards(SupabaseAuthGuard, AdminGuard)
@Controller({ path: 'admin', version: '1' })
export class AdminEmployersController {
  constructor(private readonly admin: AdminEmployersService) {}

  @Get('companies')
  @ApiOperation({
    summary: 'Every employer company, with its number of approved workers',
  })
  companies(): Promise<AdminCompany[]> {
    return this.admin.companies();
  }

  @Get('candidate-requests')
  @ApiOperation({
    summary: 'Employers asking for job seekers, newest first (admin only)',
  })
  @ApiOkResponse({ description: '{ items, total }' })
  requests(@Query() query: ListCandidateRequestsDto): Promise<AdminCandidateRequestList> {
    return this.admin.listRequests(query);
  }

  @Patch('candidate-requests/:id')
  @ApiOperation({ summary: 'Set the status of a candidate request (admin only)' })
  @ApiNotFoundResponse({ description: 'No such request.' })
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: UpdateCandidateRequestDto,
    @CurrentUser() admin: AuthUser,
  ): Promise<AdminCandidateRequest> {
    return this.admin.updateStatus(id, body.status, admin.id);
  }
}
