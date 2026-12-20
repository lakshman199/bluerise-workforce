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
  Put,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { EmployerCompany, EmployerMember } from '@bluerise/shared-types';

import { CurrentUser, SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import type { AuthUser } from '../auth/supabase-auth.service';
import { SaveCompanyDto } from './dto/employer.dto';
import { EmployerGuard } from './employer.guard';
import { EmployersService } from './employers.service';

/** The logged-in employer's own company profile and people. */
@ApiTags('Employer')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Not logged in, or the session has expired.' })
@ApiForbiddenResponse({ description: 'Logged in, but not an employer account.' })
@UseGuards(SupabaseAuthGuard, EmployerGuard)
@Controller({ path: 'employer', version: '1' })
export class EmployersController {
  constructor(private readonly employers: EmployersService) {}

  @Get('company')
  @ApiOperation({
    summary: 'My company profile',
    description: 'Answers `{ "data": null }` before the profile is created.',
  })
  @ApiOkResponse({ description: 'The company, with its company code.' })
  company(@CurrentUser() user: AuthUser): Promise<EmployerCompany | null> {
    return this.employers.findMine(user);
  }

  @Put('company')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Create or update my company profile' })
  @ApiOkResponse({ description: 'The saved company, with its company code.' })
  saveCompany(
    @CurrentUser() user: AuthUser,
    @Body() body: SaveCompanyDto,
  ): Promise<EmployerCompany> {
    return this.employers.saveMine(user, body);
  }

  @Get('members')
  @ApiOperation({ summary: 'People linked to my company, and requests to join' })
  @ApiConflictResponse({ description: 'No company profile yet.' })
  members(@CurrentUser() user: AuthUser): Promise<EmployerMember[]> {
    return this.employers.listMembers(user);
  }

  @Post('members/:id/approve')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Approve a request to join my company' })
  @ApiNotFoundResponse({ description: 'Not a person of my company.' })
  approve(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<EmployerMember> {
    return this.employers.approve(user, id);
  }

  @Delete('members/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Decline a request, or remove someone from my company' })
  @ApiNoContentResponse({ description: 'Removed.' })
  @ApiNotFoundResponse({ description: 'Not a person of my company.' })
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<void> {
    await this.employers.remove(user, id);
  }
}
