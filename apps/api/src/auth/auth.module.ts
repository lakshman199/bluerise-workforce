import { Module } from '@nestjs/common';

import { AdminGuard } from './admin.guard';
import { SupabaseAuthGuard } from './supabase-auth.guard';
import { SupabaseAuthService } from './supabase-auth.service';

@Module({
  providers: [SupabaseAuthService, SupabaseAuthGuard, AdminGuard],
  exports: [SupabaseAuthService, SupabaseAuthGuard, AdminGuard],
})
export class AuthModule {}
