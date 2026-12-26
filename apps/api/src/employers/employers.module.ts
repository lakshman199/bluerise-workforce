import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AuthModule } from '../auth/auth.module';
import { EmailModule } from '../email/email.module';
import { ResumeParserModule } from '../resume-parser/resume-parser.module';
import { PhotoStorageService } from '../resumes/photo-storage.service';
import { SavedResumeRow } from '../resumes/saved-resume.entity';
import { AdminUploadsController } from './admin-uploads.controller';
import { EmployerUploadRow } from './employer-upload.entity';
import { EmployerUploadsController } from './employer-uploads.controller';
import { EmployerUploadsService } from './employer-uploads.service';
import { EmployerRow } from './employer.entity';
import { EmployerGuard } from './employer.guard';

@Module({
  imports: [
    AuthModule,
    ResumeParserModule,
    EmailModule,
    TypeOrmModule.forFeature([EmployerRow, EmployerUploadRow, SavedResumeRow]),
  ],
  controllers: [EmployerUploadsController, AdminUploadsController],
  providers: [EmployerUploadsService, EmployerGuard, PhotoStorageService],
})
export class EmployersModule {}
