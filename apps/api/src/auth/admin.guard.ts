import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
} from '@nestjs/common';
import type { Request } from 'express';

import type { AuthUser } from './supabase-auth.service';

export const ADMIN_ROLE = 'admin';

/**
 * Lets only BlueRise admins through. Use after `SupabaseAuthGuard`, which checks the login:
 * `@UseGuards(SupabaseAuthGuard, AdminGuard)`.
 */
@Injectable()
export class AdminGuard implements CanActivate {
  private readonly logger = new Logger(AdminGuard.name);

  canActivate(context: ExecutionContext): boolean {
    const request = context
      .switchToHttp()
      .getRequest<Request & { authUser?: AuthUser }>();
    const user = request.authUser;
    if (user?.role !== ADMIN_ROLE) {
      this.logger.warn(`Admin page refused for user ${user?.id ?? 'unknown'}`);
      throw new ForbiddenException('This page is for BlueRise admins only.');
    }
    return true;
  }
}
