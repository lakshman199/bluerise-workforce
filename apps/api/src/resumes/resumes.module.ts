import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AuthModule } from '../auth/auth.module';
import { ResumesController } from './resumes.controller';
import { PhotoStorageService } from './photo-storage.service';
import { ResumesService } from './resumes.service';
import { SavedResumeRow } from './saved-resume.entity';
import { AdminResumesController } from './admin-resumes.controller';
import { AdminResumesService } from './admin-resumes.service';

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([SavedResumeRow])],
  controllers: [ResumesController, AdminResumesController],
  providers: [ResumesService, PhotoStorageService, AdminResumesService],
})
export class ResumesModule {}
