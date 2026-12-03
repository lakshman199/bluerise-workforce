import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { API_BASE_URL } from '../../../core/api/api.tokens';
import { ApplyPage } from './apply-page';

describe('ApplyPage', () => {
  let fixture: ComponentFixture<ApplyPage>;
  let root: HTMLElement;
  let http: HttpTestingController;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [ApplyPage],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: '/api/v1' },
      ],
    });
    fixture = TestBed.createComponent(ApplyPage);
    root = fixture.nativeElement as HTMLElement;
    http = TestBed.inject(HttpTestingController);
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  const type = (id: string, value: string) => {
    const input = root.querySelector<HTMLInputElement>(`#${id}`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };

  const chip = (label: string) => {
    const span = [...root.querySelectorAll('.apply__chip span')].find(
      (s) => s.textContent?.trim() === label,
    );
    const input = span?.previousElementSibling as HTMLInputElement;
    input.click();
  };

  const submit = async () => {
    root.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
    await fixture.whenStable();
  };

  async function fillRequired() {
    type('apply-firstName', 'Maria');
    type('apply-lastName', 'Lopez');
    type('apply-phone', '201-555-0147');
    type('apply-zip', '07306');
    chip('Dishwasher');
    const authorizedYes = [
      ...root.querySelectorAll<HTMLInputElement>('input[type="radio"]'),
    ].find(
      (i) => i.getAttribute('formcontrolname') === 'workAuthorized' && i.value === 'yes',
    )!;
    authorizedYes.click();
    root.querySelector<HTMLInputElement>('#apply-consent')!.click();
    await fixture.whenStable();
  }

  it('asks for every Cost Check answer, including a resume upload', () => {
    const text = root.textContent ?? '';
    for (const label of [
      'First name',
      'Phone',
      'ZIP code',
      'Are you working right now?',
      'Jobs you can do',
      'Years of experience',
      'Hourly pay you’re looking for',
      'Languages you speak',
      'Full-time or part-time?',
      'Earliest start date',
      'How far can you travel?',
      'Do you have a car?',
      'Are you authorized to work in the U.S.?',
      'Upload your resume',
    ]) {
      expect(text).toContain(label);
    }
    expect(root.querySelector('input[type="file"]')?.getAttribute('accept')).toBe(
      '.pdf,.doc,.docx',
    );
  });

  it('no longer asks about certificates, days, or shifts', () => {
    const text = root.textContent ?? '';
    for (const label of [
      'Certificates or licenses',
      'Other certificates',
      'Days you can work',
      'Shifts you can work',
    ]) {
      expect(text).not.toContain(label);
    }
    expect(text).toContain('When and where');
  });

  it('shows what is missing instead of sending an incomplete form', async () => {
    await submit();

    const text = root.textContent ?? '';
    expect(text).toContain('Choose at least one job you can do.');
    expect(text).toContain('Please answer this question.');
    expect(text).toContain('Please check the highlighted answers above.');
    http.expectNone('/api/v1/job-seekers');
  });

  it('asks what the other work is when Other is chosen', async () => {
    chip('Other');
    await fixture.whenStable();
    expect(root.querySelector('#apply-roleOther')).not.toBeNull();
  });

  it('sends a complete application and thanks the person', async () => {
    await fillRequired();
    await submit();

    const request = http.expectOne('/api/v1/job-seekers');
    const sent = JSON.parse(
      (request.request.body as FormData).get('application') as string,
    );
    expect(sent).toEqual(
      expect.objectContaining({
        firstName: 'Maria',
        zip: '07306',
        roles: ['dish'],
        jobType: 'either',
        workStatus: 'looking',
        workAuthorized: true,
        consent: true,
      }),
    );
    expect(sent.email).toBeUndefined();
    expect(sent.days).toBeUndefined();
    expect(sent.shifts).toBeUndefined();
    expect(sent.certifications).toBeUndefined();

    request.flush({
      data: { id: 'x', receivedAt: '', stored: true, resumeStored: false },
    });
    await fixture.whenStable();
    expect(root.textContent).toContain('You’re in the BlueRise talent pool');
  });

  it('refuses a resume that is not a PDF or Word file', async () => {
    const input = root.querySelector<HTMLInputElement>('#apply-resume-file')!;
    const file = new File(['hello'], 'photo.png', { type: 'image/png' });
    Object.defineProperty(input, 'files', { value: [file] });
    input.dispatchEvent(new Event('change'));
    await fixture.whenStable();

    expect(root.textContent).toContain('Choose a PDF or Word document');
  });

  it('shows the server’s reason when sending fails', async () => {
    await fillRequired();
    await submit();

    http.expectOne('/api/v1/job-seekers').flush(
      {
        statusCode: 400,
        message: ['zip must be a 5-digit ZIP code'],
        requestId: 'req-1',
      },
      { status: 400, statusText: 'Bad Request' },
    );
    await fixture.whenStable();

    expect(root.textContent).toContain('Your application was not sent');
  });
});
