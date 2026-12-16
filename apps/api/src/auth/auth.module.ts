import { Module } from '@nestjs/common';

import { StaffGuard } from './staff.guard';
import { SupabaseAuthGuard } from './supabase-auth.guard';
import { SupabaseAuthService } from './supabase-auth.service';

@Module({
  providers: [SupabaseAuthService, SupabaseAuthGuard, StaffGuard],
  exports: [SupabaseAuthService, SupabaseAuthGuard, StaffGuard],
})
export class AuthModule {}
