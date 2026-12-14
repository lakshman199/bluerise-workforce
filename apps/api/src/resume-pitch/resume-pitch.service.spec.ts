import Anthropic from '@anthropic-ai/sdk';
import {
  BadGatewayException,
  Logger,
  RequestMethod,
  ServiceUnavailableException,
} from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';

import { AppConfigService } from '../config/app-config.service';
import { buildConfiguration } from '../config/configuration';
import { validateEnvironment } from '../config/environment.schema';
import { ResumePitchController } from './resume-pitch.controller';
import {
  PITCH_MODEL,
  PITCH_SYSTEM_PROMPT,
  ResumePitchService,
  countWords,
} from './resume-pitch.service';

function makeConfig(apiKey?: string): AppConfigService {
  return new AppConfigService(
    buildConfiguration(
      validateEnvironment({
        DATABASE_URL: 'postgresql://bluerise:secret@localhost:5432/bluerise_dev',
        ...(apiKey === undefined ? {} : { ANTHROPIC_API_KEY: apiKey }),
      }),
    ),
  );
}

/** A service whose Claude client is a stub, so no test calls the real API. */
function makeService(create: jest.Mock): ResumePitchService {
  const service = new ResumePitchService(makeConfig('test-key-not-real'));
  Object.assign(service, { client: { beta: { messages: { create } } } });
  return service;
}

const DETAILS = 'Name: Daniel\nTitle: Shift Supervisor\nExperience: 7 years';

describe('ResumePitchService', () => {
  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => jest.restoreAllMocks());

  it('is switched off, and answers 503, when no API key is configured', async () => {
    const service = new ResumePitchService(makeConfig());
    expect(service.enabled).toBe(false);
    await expect(service.write(DETAILS)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('treats a blank key as no key', () => {
    expect(new ResumePitchService(makeConfig('   ')).enabled).toBe(false);
  });

  it('sends the details wrapped as data, and returns the script with its word count', async () => {
    const create = jest.fn().mockResolvedValue({
      model: PITCH_MODEL,
      stop_reason: 'end_turn',
      content: [{ type: 'text', text: '  Hi, I am Daniel. I run busy kitchens.  ' }],
    });
    const service = makeService(create);

    await expect(service.write(DETAILS)).resolves.toEqual({
      script: 'Hi, I am Daniel. I run busy kitchens.',
      words: 8,
      aiModel: PITCH_MODEL,
    });

    const request = create.mock.calls[0][0];
    expect(request.model).toBe(PITCH_MODEL);
    expect(request.system).toBe(PITCH_SYSTEM_PROMPT);
    expect(request.fallbacks).toBe('default');
    expect(request.messages[0].content).toContain(
      `<job_seeker_details>\n${DETAILS}\n</job_seeker_details>`,
    );
  });

  it('answers 502 when the model declines', async () => {
    const service = makeService(
      jest
        .fn()
        .mockResolvedValue({ model: PITCH_MODEL, stop_reason: 'refusal', content: [] }),
    );
    await expect(service.write(DETAILS)).rejects.toBeInstanceOf(BadGatewayException);
  });

  it('answers 503 when the key is rejected, without exposing the provider error', async () => {
    const error = new Anthropic.AuthenticationError(
      401,
      undefined,
      'bad key',
      new Headers(),
    );
    const service = makeService(jest.fn().mockRejectedValue(error));

    const result = service.write(DETAILS);
    await expect(result).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(result).rejects.toThrow('AI pitch writing is not set up correctly.');
  });

  it('answers 502 when the AI service cannot be reached', async () => {
    const service = makeService(jest.fn().mockRejectedValue(new Error('network down')));
    await expect(service.write(DETAILS)).rejects.toBeInstanceOf(BadGatewayException);
  });

  it('counts words across spaces and line breaks', () => {
    expect(countWords(' one two\nthree  four ')).toBe(4);
    expect(countWords('')).toBe(0);
  });
});

describe('ResumePitchController routes', () => {
  it('exposes only POST /resume-pitch', () => {
    const handlers = Object.getOwnPropertyNames(ResumePitchController.prototype).filter(
      (name) => name !== 'constructor',
    );
    expect(handlers).toEqual(['create']);
    expect(Reflect.getMetadata(PATH_METADATA, ResumePitchController)).toBe(
      'resume-pitch',
    );
    expect(
      Reflect.getMetadata(METHOD_METADATA, ResumePitchController.prototype.create),
    ).toBe(RequestMethod.POST);
  });
});
