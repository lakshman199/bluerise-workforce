import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { AuthService } from '../auth/auth.service';
import { API_BASE_URL } from './api.tokens';
import { NotLoggedInError, SavedResumeService } from './saved-resume.service';

const URL = 'http://api.test/api/v1/resumes/me';

function setUp(token: string | null) {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: API_BASE_URL, useValue: 'http://api.test/api/v1' },
      { provide: AuthService, useValue: { accessToken: () => Promise.resolve(token) } },
    ],
  });
  return {
    service: TestBed.inject(SavedResumeService),
    http: TestBed.inject(HttpTestingController),
  };
}

/** Lets the awaited login token resolve so the request is sent. */
const tick = () => new Promise((resolve) => setTimeout(resolve));

describe('SavedResumeService', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('sends the login token and unwraps the saved resume', async () => {
    const { service, http } = setUp('token-1');
    const loaded = service.load();
    await tick();

    const request = http.expectOne(URL);
    expect(request.request.headers.get('Authorization')).toBe('Bearer token-1');
    request.flush({
      data: { resume: { first: 'Maria' }, updatedAt: 'x', hasPhoto: true },
    });

    expect(await loaded).toEqual({
      resume: { first: 'Maria' },
      updatedAt: 'x',
      hasPhoto: true,
    });
  });

  it('uploads the photo as a file', async () => {
    const { service, http } = setUp('token-1');
    const saved = service.savePhoto(new Blob(['jpg'], { type: 'image/jpeg' }));
    await tick();

    const request = http.expectOne(`${URL}/photo`);
    expect(request.request.method).toBe('PUT');
    expect((request.request.body as FormData).get('photo')).toBeInstanceOf(Blob);
    request.flush(null, { status: 204, statusText: 'No Content' });
    await saved;
  });

  it('answers null when no photo is saved', async () => {
    const { service, http } = setUp('token-1');
    const photo = service.loadPhoto();
    await tick();

    http
      .expectOne(`${URL}/photo`)
      .flush(new Blob(), { status: 404, statusText: 'Not Found' });
    expect(await photo).toBeNull();
  });

  it('sends nothing when nobody is logged in', async () => {
    const { service } = setUp(null);
    await expect(service.load()).rejects.toBeInstanceOf(NotLoggedInError);
  });
});
