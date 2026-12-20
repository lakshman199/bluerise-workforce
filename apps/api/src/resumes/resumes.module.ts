import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AuthModule } from '../auth/auth.module';
import { EmployerMemberRow } from '../employers/employer-member.entity';
import { EmployerRow } from '../employers/employer.entity';
import { ResumesController } from './resumes.controller';
import { PhotoStorageService } from './photo-storage.service';
import { ResumesService } from './resumes.service';
import { SavedResumeRow } from './saved-resume.entity';
import { AdminResumesController } from './admin-resumes.controller';
import { AdminResumesService } from './admin-resumes.service';

@Module({
  imports: [
    AuthModule,
    TypeOrmModule.forFeature([SavedResumeRow, EmployerMemberRow, EmployerRow]),
  ],
  controllers: [ResumesController, AdminResumesController],
  providers: [ResumesService, PhotoStorageService, AdminResumesService],
  exports: [PhotoStorageService],
})
export class ResumesModule {}
