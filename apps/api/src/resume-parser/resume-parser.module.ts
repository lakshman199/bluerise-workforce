import { Module } from '@nestjs/common';
import { ResumeParserController } from './resume-parser.controller';
import { GeminiResumeClient, ResumeParserService } from './resume-parser.service';

@Module({
  controllers: [ResumeParserController],
  providers: [GeminiResumeClient, ResumeParserService],
  exports: [ResumeParserService],
})
export class ResumeParserModule {}
