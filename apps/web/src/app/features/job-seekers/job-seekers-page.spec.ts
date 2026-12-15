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
    expect(text).toContain('dignity');
    expect(text).toContain('career development');
    expect(text).toContain('Inclusive employment pathways');
    for (const area of SEEKERS_AREAS) {
      expect(text).toContain(area.label);
    }
    expect(text).toContain('talent pool');
    expect(text).not.toContain('resume cannot be submitted');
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
      'inclusion commitment',
    );
  });

  it('sends Submit Resume to the talent pool form and keeps Find Jobs as coming soon', () => {
    const root = render();
    const links = [...root.querySelectorAll('a[href="/job-seekers/apply"]')].map((a) =>
      a.textContent?.trim(),
    );
    const findJobs = [...root.querySelectorAll('.seekers__note li')].find((li) =>
      li.textContent?.includes('Find Jobs'),
    );

    expect(links).toEqual(['Submit Resume', 'Join the Talent Pool']);
    expect(findJobs?.querySelector('a')).toBeNull();
    expect(findJobs?.textContent).toContain('Coming soon');
  });

  it('links to the resume builder next to the talent pool button', () => {
    const root = render();
    const link = root.querySelector(
      '.seekers__apply a[href="/job-seekers/resume-builder"]',
    );

    expect(link?.textContent?.trim()).toBe('Build Your Resume');
  });
});
