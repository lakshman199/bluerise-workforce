import {
  BadGatewayException,
  ServiceUnavailableException,
  ValidationPipe,
  VersioningType,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ResponseEnvelopeInterceptor } from '../common/interceptors/response-envelope.interceptor';
import { ResumeParserModule } from './resume-parser.module';
import { GeminiResumeClient, ResumeParserService } from './resume-parser.service';
import { type ParsedResume, validateResume } from './resume-schema';

const blank: ParsedResume = {
  titlePrefix: null,
  firstName: null,
  middleName: null,
  lastName: null,
  preferredName: null,
  phone: null,
  email: null,
  addressLine1: null,
  addressLine2: null,
  city: null,
  stateProvince: null,
  postalCode: null,
  country: null,
  professionalSummary: null,
  workExperience: [],
  education: [],
  technicalSkills: [],
  spokenLanguages: [],
  projects: [],
  certifications: [],
  websites: [],
  github: null,
  linkedin: null,
};
const parse = (fields: Partial<ParsedResume>, source = '') =>
  validateResume(JSON.stringify({ ...blank, ...fields }), source);

describe('Resume parser', () => {
  it('trims, validates and checks contact fields against the source', () => {
    const source =
      'Alex Stone\nalex@example.org | +1 202-555-0147\nWarrensburg, Missouri';
    expect(
      parse(
        {
          firstName: ' Alex ',
          phone: '+1 202-555-0147',
          email: 'alex@example.org',
          city: 'Warrensburg',
          stateProvince: 'Missouri',
          postalCode: '64093',
          country: 'United States',
          addressLine1: '123 Fake Street',
        },
        source,
      ),
    ).toMatchObject({
      firstName: 'Alex',
      phone: '+12025550147',
      email: 'alex@example.org',
      city: 'Warrensburg',
      stateProvince: 'Missouri',
      postalCode: null,
      country: null,
      addressLine1: null,
    });
    expect(parse({ email: 'bad@', phone: '123' }, '123 bad@')).toEqual(blank);
  });
  it('normalizes dates without adding precision and deduplicates entries', () => {
    const job = {
      employer: 'Sample',
      jobTitle: 'Graduate Student Employee',
      location: null,
      startDate: 'Jan 2024',
      current: true,
      endDate: 'Present',
      bullets: [' Built tools ', 'built tools'],
    };
    const r = parse({
      workExperience: [job, job],
      education: [
        {
          degree: 'MS',
          institution: 'Sample University',
          location: null,
          fieldOfStudy: 'Computing',
          startDate: '2022',
          endDate: '2024-02-31',
          gpa: null,
        },
      ],
      certifications: [{ name: 'Cloud', issuer: null, date: '5/2024' }],
    });
    expect(r.workExperience).toEqual([
      { ...job, startDate: '2024-01', endDate: null, bullets: ['Built tools'] },
    ]);
    expect(r.education[0]).toMatchObject({ startDate: '2022', endDate: null });
    expect(r.certifications[0]?.date).toBe('2024-05');
  });
  it('preserves custom and service skills without duplicate casing', () => {
    expect(
      parse(
        {
          technicalSkills: [
            'Customer Service',
            'customer service',
            'Cleaning & Sanitation',
            'FastAPI',
          ],
        },
        'Skills: Customer Service, Cleaning & Sanitation, FastAPI',
      ).technicalSkills,
    ).toEqual(['Customer Service', 'Cleaning & Sanitation', 'FastAPI']);
  });
  it('rejects programming and unsubstantiated spoken languages', () => {
    const fields = {
      technicalSkills: ['Python', 'python', 'Java', 'SQL'],
      spokenLanguages: ['Python', 'Java', 'SQL', 'English', 'Telugu'],
    };
    expect(parse(fields, 'Technical Skills\nLanguages: Python, Java, SQL')).toMatchObject(
      { technicalSkills: ['Python', 'Java', 'SQL'], spokenLanguages: [] },
    );
    expect(parse(fields, 'Spoken Languages: English, Telugu').spokenLanguages).toEqual([
      'English',
      'Telugu',
    ]);
  });
  it('limits spoken evidence to its section and only accepts printed links', () => {
    const result = parse(
      {
        spokenLanguages: ['Hindi', 'English'],
        github: 'github.com/sample',
        linkedin: 'linkedin.com/in/absent',
        websites: ['javascript://example.com'],
      },
      'github.com/sample\nLanguages: Hindi\nExperience\nEnglish Teacher\njavascript://example.com',
    );
    expect(result.spokenLanguages).toEqual(['Hindi']);
    expect(result.github).toBe('https://github.com/sample');
    expect(result.linkedin).toBeNull();
    expect(result.websites).toEqual([]);
  });
  it('drops unsafe links and duplicate projects', () => {
    const project = {
      name: 'Classifier',
      link: 'javascript:alert(1)',
      technologies: ['AI', 'AI'],
      description: null,
      bullets: [],
    };
    expect(
      parse({
        projects: [project, project],
        github: 'https://github.com.example.org/name',
      }),
    ).toMatchObject({ github: null, projects: [{ link: null, technologies: ['AI'] }] });
  });
  it.each([
    'private malformed response',
    JSON.stringify({ ...blank, education: 'invalid' }),
    JSON.stringify({ ...blank, consent: true }),
  ])('returns a controlled error for invalid model output %#', async (raw) => {
    const service = new ResumeParserService({ generate: async () => raw });
    await expect(service.parse('sample')).rejects.toThrow(BadGatewayException);
    await expect(service.parse('sample')).rejects.toThrow(
      'Invalid resume parser response.',
    );
  });
  it('fails safely before calling Gemini without a key', async () => {
    const env = jest.replaceProperty(process, 'env', {
      ...process.env,
      GEMINI_API_KEY: ' ',
    });
    try {
      await expect(new GeminiResumeClient().generate('sample')).rejects.toThrow(
        ServiceUnavailableException,
      );
    } finally {
      env.restore();
    }
  });
  it('accepts only extracted text and returns the validated envelope without caching', async () => {
    const generate = jest.fn().mockResolvedValue(JSON.stringify(blank));
    const moduleRef = await Test.createTestingModule({ imports: [ResumeParserModule] })
      .overrideProvider(GeminiResumeClient)
      .useValue({ generate })
      .compile();
    const app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.enableVersioning({ type: VersioningType.URI });
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
        errorHttpStatusCode: 422,
      }),
    );
    app.useGlobalInterceptors(new ResponseEnvelopeInterceptor());
    await app.init();
    try {
      const post = () => request(app.getHttpServer()).post('/api/v1/resume-parser');
      for (const body of [
        { text: '  ' },
        { text: 42 },
        { text: 'x'.repeat(40001) },
        { text: '%PDF-1.7' },
        { text: 'PK\x03\x04abc' },
        { text: 'sample', file: 'file' },
      ])
        await post().send(body).expect(422);
      expect(generate).not.toHaveBeenCalled();
      await post()
        .send({ text: ' sample ' })
        .expect(200, { data: blank })
        .expect('Cache-Control', 'no-store');
      expect(generate).toHaveBeenCalledWith('sample');
    } finally {
      await app.close();
    }
  });
});
