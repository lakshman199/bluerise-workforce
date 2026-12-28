import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AuthModule } from '../auth/auth.module';
import { EmployerUploadRow } from '../employers/employer-upload.entity';
import { EmployerRow } from '../employers/employer.entity';
import { EmployerGuard } from '../employers/employer.guard';
import { EmployerJobSeekersController } from './employer-job-seekers.controller';
import { ResumesController } from './resumes.controller';
import { PhotoStorageService } from './photo-storage.service';
import { ResumesService } from './resumes.service';
import { SavedResumeRow } from './saved-resume.entity';
import { AdminResumesController } from './admin-resumes.controller';
import { AdminResumesService } from './admin-resumes.service';

@Module({
  imports: [
    AuthModule,
    TypeOrmModule.forFeature([SavedResumeRow, EmployerUploadRow, EmployerRow]),
  ],
  controllers: [ResumesController, AdminResumesController, EmployerJobSeekersController],
  providers: [ResumesService, PhotoStorageService, AdminResumesService, EmployerGuard],
})
export class ResumesModule {}
