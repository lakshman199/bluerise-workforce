import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AuthModule } from '../auth/auth.module';
import { ResumeParserModule } from '../resume-parser/resume-parser.module';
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
    TypeOrmModule.forFeature([EmployerRow, EmployerUploadRow]),
  ],
  controllers: [EmployerUploadsController, AdminUploadsController],
  providers: [EmployerUploadsService, EmployerGuard],
})
export class EmployersModule {}
