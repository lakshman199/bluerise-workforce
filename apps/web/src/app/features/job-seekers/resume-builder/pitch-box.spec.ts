import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { API_BASE_URL } from '../../../core/api/api.tokens';
import { PitchBox } from './pitch-box';
import {
  type Resume,
  blankResume,
  pitchDetails,
  sampleResume,
} from './resume-builder-data';

describe('pitchDetails', () => {
  it('includes sections 1 to 8 but never email, phone, links, salary or references', () => {
    const text = pitchDetails(sampleResume());

    expect(text).toContain('First name: Daniel');
    expect(text).toContain('Shift Supervisor at Harbor Grill');
    expect(text).toContain('Food safety (Expert)');
    expect(text).toContain('Employee of the Month');
    expect(text).not.toContain('Rivera'); // last name is not needed
    expect(text).not.toContain('daniel.rivera@email.com');
    expect(text).not.toContain('555-0148');
    expect(text).not.toContain('linkedin');
    expect(text).not.toContain('$');
    expect(text).not.toContain('Maria Lopez');
  });

  it('is empty for a blank resume', () => {
    expect(pitchDetails(blankResume())).toBe('');
  });
});

describe('PitchBox', () => {
  let fixture: ComponentFixture<PitchBox>;
  let root: HTMLElement;
  let http: HttpTestingController;
  let emitted: string[];

  async function render(resume: Resume) {
    TestBed.configureTestingModule({
      imports: [PitchBox],
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: '/api/v1' },
      ],
    });
    fixture = TestBed.createComponent(PitchBox);
    fixture.componentRef.setInput('resume', resume);
    emitted = [];
    fixture.componentInstance.pitchChange.subscribe((v) => emitted.push(v));
    root = fixture.nativeElement as HTMLElement;
    http = TestBed.inject(HttpTestingController);
    await fixture.whenStable();
  }

  afterEach(() => http.verify());

  const aiButton = () => root.querySelector<HTMLButtonElement>('.pitch__head button')!;

  it('says exactly what is sent before anything is sent', async () => {
    await render({ ...sampleResume(), pitch: '' });

    expect(aiButton().textContent?.trim()).toBe('Write my pitch with AI');
    expect(root.textContent).toContain(
      'sends your answers from sections 1 to 8 to Claude',
    );
    expect(root.textContent).toContain(
      'email, phone, links, salary and references are not sent',
    );
  });

  it('writes a pitch with AI and labels it as AI-written', async () => {
    await render({ ...sampleResume(), pitch: '' });
    aiButton().click();
    await fixture.whenStable();

    const request = http.expectOne('/api/v1/resume-pitch');
    expect(request.request.method).toBe('POST');
    expect(request.request.body.consent).toBe(true);
    expect(request.request.body.details).toContain('First name: Daniel');
    expect(request.request.body.details).not.toContain('daniel.rivera@email.com');
    expect(aiButton().textContent?.trim()).toBe('Writing…');

    request.flush({
      data: { script: 'Hi, I am Daniel.', words: 4, aiModel: 'claude-opus-5-5' },
    });
    await fixture.whenStable();

    expect(emitted).toEqual(['Hi, I am Daniel.']);
    fixture.componentRef.setInput('resume', {
      ...sampleResume(),
      pitch: 'Hi, I am Daniel.',
    });
    await fixture.whenStable();
    expect(root.querySelector('.pitch__badge')?.textContent).toContain(
      'Written by AI (claude-opus-5-5)',
    );

    const box = root.querySelector<HTMLTextAreaElement>('textarea')!;
    box.value = 'Hi, I am Dan.';
    box.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(root.querySelector('.pitch__badge')?.textContent).toContain(
      'Written by AI, edited by you.',
    );
  });

  it('explains plainly when AI writing is switched off', async () => {
    await render(sampleResume());
    aiButton().click();
    http.expectOne('/api/v1/resume-pitch').flush(
      {
        statusCode: 503,
        error: 'Service Unavailable',
        message: ['AI pitch writing is not switched on yet.'],
        requestId: 'r1',
        timestamp: '2026-12-11T00:00:00.000Z',
        path: '/api/v1/resume-pitch',
      },
      { status: 503, statusText: 'Service Unavailable' },
    );
    await fixture.whenStable();

    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      'You can still write your pitch in the box yourself.',
    );
    expect(emitted).toEqual([]);
  });

  it('waits for some details before offering AI writing', async () => {
    await render(blankResume());
    expect(aiButton().disabled).toBe(true);
    expect(root.textContent).toContain('Fill in sections 1 to 8 first');
  });

  it('shows the reading time and warns when it runs long', async () => {
    await render({ ...blankResume(), pitch: Array(250).fill('word').join(' ') });
    expect(root.querySelector('.pitch__length')?.textContent).toContain(
      '250 words · about 107 seconds',
    );
    expect(root.querySelector('.pitch__length')?.textContent).toContain(
      'aim for about 90',
    );
  });
});
