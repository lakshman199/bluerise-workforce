import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { CompanyLookup, MyEmployerLink } from '@bluerise/shared-types';

import { CurrentUser, SupabaseAuthGuard } from '../auth/supabase-auth.guard';
import type { AuthUser } from '../auth/supabase-auth.service';
import { CompanyCodeDto, WorkEmailConfirmDto, WorkEmailDto } from './dto/employer.dto';
import { EmployerLinkService } from './employer-link.service';

/** A logged-in worker joining their employer's company with its company code. */
@ApiTags('Employer link')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Not logged in, or the session has expired.' })
@UseGuards(SupabaseAuthGuard)
@Controller({ path: 'employer-link', version: '1' })
export class EmployerLinkController {
  constructor(private readonly links: EmployerLinkService) {}

  @Get('me')
  @ApiOperation({
    summary: 'My employer',
    description: 'Answers `{ "data": null }` when not linked to any company.',
  })
  mine(@CurrentUser() user: AuthUser): Promise<MyEmployerLink | null> {
    return this.links.mine(user);
  }

  @Delete('me')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Leave my employer (or cancel my request)' })
  @ApiNoContentResponse({ description: 'Done, or there was nothing to leave.' })
  async leave(@CurrentUser() user: AuthUser): Promise<void> {
    await this.links.leave(user);
  }

  // Tight limit: this is the only route that says whether a code exists.
  @Post('lookup')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Which company a company code belongs to' })
  @ApiOkResponse({ description: '{ companyCode, companyName, emailDomain }' })
  @ApiNotFoundResponse({ description: 'No company has that code.' })
  lookup(@Body() body: CompanyCodeDto): Promise<CompanyLookup> {
    return this.links.lookup(body.companyCode);
  }

  @Post('work-email')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Email a 6-digit code to my company email',
    description:
      'Answers `{ "data": null }` when the code was sent, or my new link when my verified login email already is the company email.',
  })
  @ApiConflictResponse({
    description: 'The company has no email domain, or I am linked elsewhere.',
  })
  @ApiTooManyRequestsResponse({ description: 'Asked for too many codes.' })
  @ApiServiceUnavailableResponse({ description: 'Sending emails is not switched on.' })
  sendCode(
    @CurrentUser() user: AuthUser,
    @Body() body: WorkEmailDto,
  ): Promise<MyEmployerLink | null> {
    return this.links.sendWorkEmailCode(user, body.companyCode, body.workEmail);
  }

  @Post('work-email/confirm')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Confirm the 6-digit code and join the company' })
  confirm(
    @CurrentUser() user: AuthUser,
    @Body() body: WorkEmailConfirmDto,
  ): Promise<MyEmployerLink> {
    return this.links.confirmWorkEmail(user, body.companyCode, body.workEmail, body.code);
  }

  @Post('request')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Ask the employer to approve me (no company email)' })
  request(
    @CurrentUser() user: AuthUser,
    @Body() body: CompanyCodeDto,
  ): Promise<MyEmployerLink> {
    return this.links.requestApproval(user, body.companyCode);
  }
}
