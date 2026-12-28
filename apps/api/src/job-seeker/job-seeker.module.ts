import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AuthModule } from '../auth/auth.module';
import { EmployerGuard } from '../employers/employer.guard';
import { JobSeekerController } from './job-seeker.controller';
import { JobSeekerSubmission } from './job-seeker.entity';
import { JobSeekerService } from './job-seeker.service';
import {
  AdminTalentPoolController,
  EmployerTalentPoolController,
} from './talent-pool.controller';
import { TalentPoolService } from './talent-pool.service';

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([JobSeekerSubmission])],
  controllers: [
    JobSeekerController,
    AdminTalentPoolController,
    EmployerTalentPoolController,
  ],
  providers: [JobSeekerService, TalentPoolService, EmployerGuard],
})
export class JobSeekerModule {}
