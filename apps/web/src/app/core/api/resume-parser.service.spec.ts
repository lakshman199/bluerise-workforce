import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from './api.tokens';
import { ResumeParserService } from './resume-parser.service';

describe('ResumeParserService', () => {
  let service: ResumeParserService;
  let http: HttpTestingController;
  const path = '/api/v1/resume-parser';
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: '/api/v1' },
      ],
    });
    service = TestBed.inject(ResumeParserService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => {
    vi.useRealTimers();
    http.verify();
  });
  it('posts only extracted text and unwraps partial data', async () => {
    const result = service.parse('resume text', new AbortController().signal);
    const req = http.expectOne(path);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ text: 'resume text' });
    req.flush({ data: { firstName: 'Alex' } });
    expect(await result).toEqual({ firstName: 'Alex' });
  });
  it.each([400, 422, 429, 500, 503])(
    'permits local fallback on HTTP %s',
    async (status) => {
      const result = service.parse('text', new AbortController().signal);
      http.expectOne(path).flush(null, { status, statusText: 'Failure' });
      expect(await result).toBeNull();
    },
  );
  it('handles network failure', async () => {
    const result = service.parse('text', new AbortController().signal);
    http.expectOne(path).error(new ProgressEvent('error'));
    expect(await result).toBeNull();
  });
  it('cancels stale requests', async () => {
    const controller = new AbortController();
    const result = service.parse('text', controller.signal);
    const req = http.expectOne(path);
    controller.abort();
    expect(req.cancelled).toBe(true);
    expect(await result).toBeNull();
  });
  it('stops waiting after the parser timeout', async () => {
    vi.useFakeTimers();
    const result = service.parse('text', new AbortController().signal);
    const req = http.expectOne(path);
    await vi.advanceTimersByTimeAsync(50000);
    expect(req.cancelled).toBe(true);
    expect(await result).toBeNull();
  });
});
