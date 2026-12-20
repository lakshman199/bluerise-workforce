import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';

import type { AuthUser } from '../auth/supabase-auth.service';

/**
 * Lets only employer accounts through. Use after `SupabaseAuthGuard`:
 * `@UseGuards(SupabaseAuthGuard, EmployerGuard)`.
 *
 * The account type comes from user_metadata, which a person can change about themselves.
 * That is acceptable here because employer accounts need no approval anyway: anyone may
 * sign up as one. What keeps companies apart is that every query is limited to the company
 * whose owner is the logged-in person, never one named in the request.
 */
@Injectable()
export class EmployerGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context
      .switchToHttp()
      .getRequest<Request & { authUser?: AuthUser }>();
    if (request.authUser?.accountType !== 'employer') {
      throw new ForbiddenException('This page is for employer accounts.');
    }
    return true;
  }
}
