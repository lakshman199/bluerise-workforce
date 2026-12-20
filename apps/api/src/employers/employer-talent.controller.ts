import {
  Body,
  Controller,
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
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type {
  EmployerCandidateRequest,
  EmployerMemberResume,
  JobSeekerDetail,
  JobSeekerList,
} from '@bluerise/shared-types';
import type { Response } from 'express';

import { CurrentUser, SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import type { AuthUser } from '../auth/supabase-auth.service';
import { CandidateRequestDto } from './dto/candidate-request.dto';
import { ListJobSeekersDto } from './dto/list-job-seekers.dto';
import { EmployerGuard } from './employer.guard';
import { EmployerTalentService } from './employer-talent.service';

/** Resumes an employer may read: their own people in full, other job seekers blanked out. */
@ApiTags('Employer')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Not logged in, or the session has expired.' })
@ApiForbiddenResponse({ description: 'Logged in, but not an employer account.' })
@ApiConflictResponse({ description: 'No company profile yet.' })
@UseGuards(SupabaseAuthGuard, EmployerGuard)
@Controller({ path: 'employer', version: '1' })
export class EmployerTalentController {
  constructor(private readonly talent: EmployerTalentService) {}

  @Get('members/:id/resume')
  @ApiOperation({
    summary: 'The whole saved resume of one of my approved people',
    description: '`resume` is null when they have not saved one yet.',
  })
  @ApiNotFoundResponse({ description: 'Not an approved person of my company.' })
  memberResume(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<EmployerMemberResume> {
    return this.talent.memberResume(user, id);
  }

  @Get('members/:id/resume/photo')
  @ApiOperation({ summary: 'The resume photo of one of my approved people' })
  @ApiProduces('image/jpeg', 'image/png')
  @ApiNotFoundResponse({ description: 'Not my person, or no photo saved.' })
  async memberPhoto(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Res() response: Response,
  ): Promise<void> {
    const photo = await this.talent.memberPhoto(user, id);
    response
      .status(HttpStatus.OK)
      .type(photo.contentType)
      .setHeader('Cache-Control', 'private, no-store')
      .send(photo.data);
  }

  @Get('job-seekers')
  @ApiOperation({
    summary: 'Job seekers of no company, without personal details',
    description:
      'Newest first. People who are approved workers of a company are left out.',
  })
  @ApiOkResponse({ description: '{ items, total }' })
  jobSeekers(
    @CurrentUser() user: AuthUser,
    @Query() query: ListJobSeekersDto,
  ): Promise<JobSeekerList> {
    return this.talent.listJobSeekers(user, query);
  }

  @Get('job-seekers/:id')
  @ApiOperation({ summary: 'One job seeker resume, without personal details' })
  @ApiNotFoundResponse({ description: 'No such job seeker.' })
  jobSeeker(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<JobSeekerDetail> {
    return this.talent.jobSeeker(user, id);
  }

  @Post('job-seekers/:id/request')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Ask BlueRise for this job seeker',
    description:
      'BlueRise admins follow up by hand. Asking again keeps the first request. No ' +
      'personal details are sent back.',
  })
  @ApiNotFoundResponse({ description: 'No such job seeker.' })
  requestCandidate(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: CandidateRequestDto,
  ): Promise<EmployerCandidateRequest> {
    return this.talent.requestCandidate(user, id, body.note);
  }
}
