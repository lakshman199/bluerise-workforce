import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import type { CreateJobSeekerRequest } from '@bluerise/shared-types';

import { API_BASE_URL } from './api.tokens';
import { JobSeekerService } from './job-seeker.service';

const application: CreateJobSeekerRequest = {
  firstName: 'Maria',
  lastName: 'Lopez',
  phone: '+12015550147',
  email: 'sample@example.com',
  addressLine1: '123 Main St',
  city: 'Jersey City',
  stateProvince: 'NJ',
  country: 'United States',
  postalCode: '07306',
  workStatus: 'looking',
  roles: ['dish'],
  certifications: [],
  days: ['mon'],
  shifts: ['morning'],
  jobType: 'either',
  workAuthorized: true,
  consent: true,
};

describe('JobSeekerService', () => {
  function setup() {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://api.test/api/v1' },
      ],
    });
    return {
      service: TestBed.inject(JobSeekerService),
      http: TestBed.inject(HttpTestingController),
    };
  }

  it('posts the answers and resume as multipart form data and unwraps the envelope', () => {
    const { service, http } = setup();
    const resume = new File(['%PDF-1.7'], 'cv.pdf', { type: 'application/pdf' });

    let resumeStored: boolean | undefined;
    service.submit(application, resume).subscribe((r) => (resumeStored = r.resumeStored));

    const request = http.expectOne('http://api.test/api/v1/job-seekers');
    expect(request.request.method).toBe('POST');
    const body = request.request.body as FormData;
    expect(body).toBeInstanceOf(FormData);
    expect(JSON.parse(body.get('application') as string)).toEqual(application);
    expect((body.get('resume') as File).name).toBe('cv.pdf');

    request.flush({
      data: {
        id: '44444444-4444-4444-8444-444444444444',
        receivedAt: '2026-12-01T20:00:00.000Z',
        stored: true,
        resumeStored: true,
      },
    });
    expect(resumeStored).toBe(true);
    http.verify();
  });

  it('leaves the resume part out when there is no file', () => {
    const { service, http } = setup();
    service.submit(application, null).subscribe();

    const request = http.expectOne('http://api.test/api/v1/job-seekers');
    expect((request.request.body as FormData).has('resume')).toBe(false);
    request.flush({
      data: { id: 'x', receivedAt: '', stored: true, resumeStored: false },
    });
    http.verify();
  });
});
