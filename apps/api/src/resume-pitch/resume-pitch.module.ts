import { Module } from '@nestjs/common';

import { ResumePitchController } from './resume-pitch.controller';
import { ResumePitchService } from './resume-pitch.service';

@Module({
  controllers: [ResumePitchController],
  providers: [ResumePitchService],
})
export class ResumePitchModule {}
