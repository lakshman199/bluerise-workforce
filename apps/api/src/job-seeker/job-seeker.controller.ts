import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UploadedFile,
  UseInterceptors,
  ValidationPipe,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiOperation,
  ApiProperty,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  RESUME_MAX_BYTES,
  type JobSeekerSubmissionReceipt,
} from '@bluerise/shared-types';
import type { Request } from 'express';

import { CreateJobSeekerDto } from './dto/create-job-seeker.dto';
import { JobSeekerService } from './job-seeker.service';
import { checkResume, type CheckedResume } from './resume-file';

/** The fields of a multer in-memory upload this controller reads. */
interface UploadedResume {
  originalname: string;
  size: number;
  buffer: Buffer;
}

class JobSeekerReceiptDto implements JobSeekerSubmissionReceipt {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: '2026-12-01T20:15:00.000Z' })
  receivedAt: string;

  @ApiProperty({ example: true })
  stored: true;

  @ApiProperty({ example: true, description: 'Whether a resume file was saved.' })
  resumeStored: boolean;
}

/** The same rules the global pipe applies to JSON bodies, run on the multipart JSON part. */
const applicationPipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  transformOptions: { enableImplicitConversion: false },
  errorHttpStatusCode: HttpStatus.BAD_REQUEST,
});

@ApiTags('Job seekers')
@Controller({ path: 'job-seekers', version: '1' })
export class JobSeekerController {
  constructor(private readonly jobSeekerService: JobSeekerService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @UseInterceptors(
    // No `dest` or `storage`: multer keeps the file in memory, so nothing touches disk.
    FileInterceptor('resume', {
      limits: { fileSize: RESUME_MAX_BYTES, files: 1, fields: 2, parts: 3 },
    }),
  )
  @ApiOperation({
    summary: 'Store a job seeker (talent pool) application',
    description:
      'multipart/form-data with an `application` field holding the JSON application and an optional `resume` file (PDF or Word, up to 4 MB).',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['application'],
      properties: {
        application: { type: 'string', description: 'JSON of CreateJobSeekerRequest' },
        resume: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiCreatedResponse({ type: JobSeekerReceiptDto })
  async create(
    @Body('application') application: unknown,
    @UploadedFile() file: UploadedResume | undefined,
    @Req() request: Request,
  ): Promise<JobSeekerSubmissionReceipt> {
    const input = await parseApplication(application);

    let resume: CheckedResume | null = null;
    if (file) {
      const checked = checkResume({
        originalName: file.originalname,
        size: file.size,
        buffer: file.buffer,
      });
      if (typeof checked === 'string') {
        throw new BadRequestException([checked]);
      }
      resume = checked;
    }

    return this.jobSeekerService.create(input, resume, {
      ip: request.ip,
      userAgent:
        typeof request.headers['user-agent'] === 'string'
          ? request.headers['user-agent']
          : undefined,
    });
  }
}

async function parseApplication(raw: unknown): Promise<CreateJobSeekerDto> {
  if (typeof raw !== 'string' || raw.length === 0) {
    throw new BadRequestException(['application is required']);
  }
  if (raw.length > 20_000) {
    throw new BadRequestException(['application is too large']);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new BadRequestException(['application must be valid JSON']);
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new BadRequestException(['application must be an object']);
  }

  return (await applicationPipe.transform(parsed, {
    type: 'body',
    metatype: CreateJobSeekerDto,
  })) as CreateJobSeekerDto;
}
