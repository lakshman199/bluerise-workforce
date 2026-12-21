import { Body, Controller, Header, HttpCode, Post } from '@nestjs/common';
import { ApiProperty, ApiTags, ApiOperation } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { IsString, Matches, NotContains, MaxLength } from 'class-validator';
import { ResumeParserService } from './resume-parser.service';

export class ParseResumeDto {
  @ApiProperty({
    description: 'Extracted resume text only. Sent to Gemini for parsing.',
    maxLength: 40000,
  })
  @IsString()
  @MaxLength(40000)
  @Matches(/\S/, { message: 'text cannot be blank' })
  @NotContains('\u0000', { message: 'Provide extracted text only' })
  @NotContains('PK\x03\x04', { message: 'Provide extracted text only' })
  @Matches(/^(?!\s*(?:%PDF-|data:application\/|JVBERi0|UEsDB))/i, {
    message: 'Provide extracted text only',
  })
  text: string;
}

@ApiTags('Resume parser')
@Controller({ path: 'resume-parser', version: '1' })
export class ResumeParserController {
  constructor(private readonly parser: ResumeParserService) {}
  @Post()
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @ApiOperation({ summary: 'Parse extracted resume text using Gemini' })
  parse(@Body() body: ParseResumeDto) {
    return this.parser.parse(body.text.trim());
  }
}
