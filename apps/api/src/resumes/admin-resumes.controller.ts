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
  AdminCityCounts,
  AdminCountryCounts,
  AdminResumeDetail,
  AdminResumeList,
  AdminStateCounts,
} from '@bluerise/shared-types';
import type { Response } from 'express';

import { AdminGuard } from '../auth/admin.guard';
import { CurrentUser, SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import type { AuthUser } from '../auth/supabase-auth.service';
import {
  AdminCityCountsDto,
  AdminCountsDto,
  ListAdminResumesDto,
} from './dto/list-admin-resumes.dto';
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

  // The count routes are declared before ':id' so "states" is not read as a resume ID.
  @Get('countries')
  @ApiOperation({ summary: 'Number of saved resumes per country (admin only)' })
  @ApiOkResponse({ description: '{ countries: [{ country, count }], noCountry, total }' })
  countryCounts(@Query() query: AdminCountsDto): Promise<AdminCountryCounts> {
    return this.adminResumes.countryCounts(query.category);
  }

  @Get('states')
  @ApiOperation({ summary: 'Number of US resumes per state (admin only)' })
  @ApiOkResponse({ description: '{ states: [{ state, count }], noState, total }' })
  stateCounts(@Query() query: AdminCountsDto): Promise<AdminStateCounts> {
    return this.adminResumes.stateCounts(query.category);
  }

  @Get('cities')
  @ApiOperation({ summary: "Number of one country's resumes per city (admin only)" })
  @ApiOkResponse({ description: '{ cities: [{ city, count }], noCity, total }' })
  cityCounts(@Query() query: AdminCityCountsDto): Promise<AdminCityCounts> {
    return this.adminResumes.cityCounts(query.country, query.category);
  }

  @Get(':id')
  @ApiOperation({ summary: 'One saved resume (admin only)' })
  @ApiNotFoundResponse({ description: 'No such resume.' })
  find(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() admin: AuthUser,
  ): Promise<AdminResumeDetail> {
    return this.adminResumes.find(id, `Admin ${admin.id}`);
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
