import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
  createParamDecorator,
} from '@nestjs/common';
import type { Request } from 'express';

import { type AuthUser, SupabaseAuthService } from './supabase-auth.service';

type RequestWithUser = Request & { authUser?: AuthUser };

/** Lets a route through only with a valid Supabase login token (`Authorization: Bearer`). */
@Injectable()
export class SupabaseAuthGuard implements CanActivate {
  constructor(private readonly auth: SupabaseAuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const header = request.headers.authorization ?? '';
    const token = /^Bearer\s+(\S+)$/i.exec(header)?.[1];
    if (!token) {
      throw new UnauthorizedException('Please log in first.');
    }
    request.authUser = await this.auth.verify(token);
    return true;
  }
}

/** The logged-in person on a route protected by `SupabaseAuthGuard`. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthUser => {
    const user = context.switchToHttp().getRequest<RequestWithUser>().authUser;
    if (!user) {
      throw new UnauthorizedException('Please log in first.');
    }
    return user;
  },
);
