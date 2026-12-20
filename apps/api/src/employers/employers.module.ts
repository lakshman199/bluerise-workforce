import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AuthModule } from '../auth/auth.module';
import { EmailModule } from '../email/email.module';
import { ResumesModule } from '../resumes/resumes.module';
import { SavedResumeRow } from '../resumes/saved-resume.entity';
import { AdminEmployersController } from './admin-employers.controller';
import { AdminEmployersService } from './admin-employers.service';
import { CandidateRequestRow } from './candidate-request.entity';
import { EmployerLinkController } from './employer-link.controller';
import { EmployerLinkService } from './employer-link.service';
import { EmployerTalentController } from './employer-talent.controller';
import { EmployerTalentService } from './employer-talent.service';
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
    ResumesModule,
    TypeOrmModule.forFeature([
      EmployerRow,
      EmployerMemberRow,
      WorkEmailCodeRow,
      SavedResumeRow,
      CandidateRequestRow,
    ]),
  ],
  controllers: [
    EmployersController,
    EmployerLinkController,
    EmployerTalentController,
    AdminEmployersController,
  ],
  providers: [
    EmployersService,
    EmployerLinkService,
    EmployerTalentService,
    AdminEmployersService,
    EmployerGuard,
  ],
})
export class EmployersModule {}
