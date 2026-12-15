import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AuthModule } from '../auth/auth.module';
import { ResumesController } from './resumes.controller';
import { PhotoStorageService } from './photo-storage.service';
import { ResumesService } from './resumes.service';
import { SavedResumeRow } from './saved-resume.entity';

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([SavedResumeRow])],
  controllers: [ResumesController],
  providers: [ResumesService, PhotoStorageService],
})
export class ResumesModule {}
