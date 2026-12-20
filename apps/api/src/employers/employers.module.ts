import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AuthModule } from '../auth/auth.module';
import { EmailModule } from '../email/email.module';
import { EmployerLinkController } from './employer-link.controller';
import { EmployerLinkService } from './employer-link.service';
import { EmployerMemberRow } from './employer-member.entity';
import { EmployerRow } from './employer.entity';
import { EmployerGuard } from './employer.guard';
import { EmployersController } from './employers.controller';
import { EmployersService } from './employers.service';
import { WorkEmailCodeRow } from './work-email-code.entity';

@Module({
  imports: [
    AuthModule,
    EmailModule,
    TypeOrmModule.forFeature([EmployerRow, EmployerMemberRow, WorkEmailCodeRow]),
  ],
  controllers: [EmployersController, EmployerLinkController],
  providers: [EmployersService, EmployerLinkService, EmployerGuard],
})
export class EmployersModule {}
