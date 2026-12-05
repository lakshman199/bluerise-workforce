import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { JobSeekerController } from './job-seeker.controller';
import { JobSeekerSubmission } from './job-seeker.entity';
import { JobSeekerService } from './job-seeker.service';

@Module({
  imports: [TypeOrmModule.forFeature([JobSeekerSubmission])],
  controllers: [JobSeekerController],
  providers: [JobSeekerService],
})
export class JobSeekerModule {}
