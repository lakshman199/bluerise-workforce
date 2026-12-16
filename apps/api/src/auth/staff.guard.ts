import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
} from '@nestjs/common';
import type { Request } from 'express';

import type { AuthUser } from './supabase-auth.service';

export const STAFF_ROLE = 'staff';

/**
 * Lets only BlueRise staff through. Use after `SupabaseAuthGuard`, which checks the login:
 * `@UseGuards(SupabaseAuthGuard, StaffGuard)`.
 */
@Injectable()
export class StaffGuard implements CanActivate {
  private readonly logger = new Logger(StaffGuard.name);

  canActivate(context: ExecutionContext): boolean {
    const request = context
      .switchToHttp()
      .getRequest<Request & { authUser?: AuthUser }>();
    const user = request.authUser;
    if (user?.role !== STAFF_ROLE) {
      this.logger.warn(`Staff page refused for user ${user?.id ?? 'unknown'}`);
      throw new ForbiddenException('This page is for BlueRise staff only.');
    }
    return true;
  }
}
