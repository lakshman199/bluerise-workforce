import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { SEEKERS_AREAS, SEEKERS_HEADLINE } from './job-seekers-content';
import { JobSeekersPage } from './job-seekers-page';

describe('JobSeekersPage', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [JobSeekersPage],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([
          { path: 'contact', children: [] },
          { path: 'inclusion', children: [] },
          { path: 'job-seekers/apply', children: [] },
          { path: 'job-seekers/resume-builder', children: [] },
        ]),
      ],
    });
  });

  function render() {
    const fixture = TestBed.createComponent(JobSeekersPage);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('uses approved employment themes and does not pretend job search is live', () => {
    const root = render();
    const text = root.textContent ?? '';

    expect(root.querySelector('h1')?.textContent).toContain(SEEKERS_HEADLINE);
    expect([...root.querySelectorAll('h2')].map((h) => h.textContent.trim())).toEqual([
      'Find meaningful work',
      'Build your career',
      'Support that continues',
      'Take your next step',
      'Need help?',
    ]);
    expect(text).not.toContain('Submit Resume');
    expect(text).not.toMatch(/apply now|view opening|now hiring/i);
    expect(text).not.toMatch(/Gusto|ADP/);
  });

  it('keeps a single h1 and a contact CTA', () => {
    const root = render();

    expect(root.querySelectorAll('h1').length).toBe(1);
    expect(root.querySelector('a[href="/contact"]')?.textContent?.trim()).toBe(
      'Contact Us',
    );
    expect(root.querySelector('a[href="/inclusion"]')?.textContent).toContain(
      'Inclusion Commitment',
    );
  });

  it('shows one talent pool link before the three upcoming tools', () => {
    const root = render();
    const links = [...root.querySelectorAll('a[href="/job-seekers/apply"]')].map((a) =>
      a.textContent?.trim(),
    );
    expect(links).toEqual(['Join the Talent Pool']);
    const tools = root.querySelectorAll('.seekers__apply + ul li');
    expect([...tools].map((item) => item.textContent.trim())).toEqual(
      SEEKERS_AREAS.map((area) => area + ' — Coming soon'),
    );
    expect(root.querySelector('.seekers__note li a')).toBeNull();
  });

  it('links to the resume builder next to the talent pool button', () => {
    const root = render();
    const link = root.querySelector(
      '.seekers__apply a[href="/job-seekers/resume-builder"]',
    );

    expect(link?.textContent?.trim()).toBe('Build Your Resume');
  });
});
