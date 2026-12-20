import { HttpErrorResponse } from '@angular/common/http';
import { type Type, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import type { JobSeekerSummary } from '@bluerise/shared-types';

import { EmployerCompanyService } from '../../core/api/employer.service';
import { EmployerJobSeekerPage } from './employer-job-seeker-page';
import { EmployerJobSeekersPage } from './employer-job-seekers-page';
import { EmployerMemberResumePage } from './employer-member-resume-page';

const api = {
  memberResume: vi.fn(),
  memberPhoto: vi.fn(),
  jobSeekers: vi.fn(),
  jobSeeker: vi.fn(),
  requestCandidate: vi.fn(),
};

async function render<T>(component: Type<T>, id = 'x-1') {
  TestBed.configureTestingModule({
    imports: [component],
    providers: [
      provideZonelessChangeDetection(),
      provideRouter([]),
      { provide: EmployerCompanyService, useValue: api },
      {
        provide: ActivatedRoute,
        useValue: { snapshot: { paramMap: new Map([['id', id]]) } },
      },
    ],
  });
  const fixture = TestBed.createComponent(component);
  const root = fixture.nativeElement as HTMLElement;
  await vi.waitFor(() => {
    fixture.detectChanges();
    expect(root.textContent).not.toMatch(/Loading (resume|job seekers)/);
  });
  return { fixture, root };
}

beforeEach(() => {
  for (const fn of Object.values(api)) fn.mockReset();
});

describe('EmployerMemberResumePage', () => {
  it('shows the whole resume of one of my people, with contact details and photo', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:photo');
    URL.revokeObjectURL = vi.fn();
    api.memberResume.mockResolvedValue({
      memberId: 'm-1',
      name: 'Sam Patel',
      resume: { first: 'Sam', last: 'Patel', email: 'sam@acme.com', title: 'Picker' },
      updatedAt: '2026-12-20T10:00:00.000Z',
      hasPhoto: true,
    });
    api.memberPhoto.mockResolvedValue(new Blob(['x'], { type: 'image/jpeg' }));
    const { fixture, root } = await render(EmployerMemberResumePage, 'm-1');

    expect(api.memberResume).toHaveBeenCalledWith('m-1');
    expect(root.querySelector('h1')?.textContent).toContain('Sam Patel');
    expect(root.querySelector('a[href="mailto:sam@acme.com"]')).not.toBeNull();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(
        root
          .querySelector<HTMLImageElement>('br-resume-preview img')
          ?.getAttribute('src'),
      ).toBe('blob:photo');
    });
  });

  it('says when the person has not saved a resume yet', async () => {
    api.memberResume.mockResolvedValue({
      memberId: 'm-1',
      name: 'Sam Patel',
      resume: null,
      updatedAt: null,
      hasPhoto: false,
    });
    const { root } = await render(EmployerMemberResumePage, 'm-1');
    expect(root.textContent).toContain('Sam Patel has not saved a resume yet.');
    expect(root.querySelector('br-resume-preview')).toBeNull();
  });

  it('says so when the resume cannot be loaded', async () => {
    api.memberResume.mockRejectedValue(new Error('gone'));
    const { root } = await render(EmployerMemberResumePage, 'm-1');
    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      'This resume could not be loaded.',
    );
  });
});

describe('EmployerJobSeekersPage', () => {
  const seeker: JobSeekerSummary = {
    id: 'r-1',
    title: 'Forklift Operator',
    years: '4',
    category: 'Warehouse & Logistics',
    positionType: 'Forklift Operator',
    state: 'NJ',
    modes: ['On-site'],
    skills: ['Forklift', 'OSHA'],
    updatedAt: '2026-12-20T10:00:00.000Z',
  };

  it('lists job seekers by title, skills and state, linking to each', async () => {
    api.jobSeekers.mockResolvedValue({ items: [seeker], total: 1 });
    const { root } = await render(EmployerJobSeekersPage);

    expect(root.textContent).toContain('1 job seeker');
    const row = root.querySelector('tbody tr')!;
    expect(row.textContent).toContain('4 years experience');
    expect(row.textContent).toContain('Forklift, OSHA');
    expect(row.textContent).toContain('NJ');
    expect(row.querySelector('a')?.getAttribute('href')).toBe(
      '/employer/job-seekers/r-1',
    );
  });

  it('searches from the first page', async () => {
    api.jobSeekers.mockResolvedValue({ items: [], total: 0 });
    const { fixture, root } = await render(EmployerJobSeekersPage);

    root.querySelector<HTMLInputElement>('#seekers-q')!.value = ' forklift ';
    root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await fixture.whenStable();
    expect(api.jobSeekers).toHaveBeenLastCalledWith({
      q: 'forklift',
      category: '',
      limit: 25,
      offset: 0,
    });
    fixture.detectChanges();
    expect(root.textContent).toContain('No job seekers match this search.');
  });

  it('asks for the company profile first when there is none', async () => {
    api.jobSeekers.mockRejectedValue(
      new HttpErrorResponse({
        status: 409,
        error: { statusCode: 409, message: 'Create your company profile first.' },
      }),
    );
    const { root } = await render(EmployerJobSeekersPage);
    expect(root.textContent).toContain('Create your company profile');
    expect(root.querySelector('form')).toBeNull();
  });
});

describe('EmployerJobSeekerPage', () => {
  it('shows the resume without personal details', async () => {
    api.jobSeeker.mockResolvedValue({
      id: 'r-1',
      resume: { title: 'Forklift Operator', state: 'NJ', showPhoto: false },
      updatedAt: '2026-12-20T10:00:00.000Z',
    });
    const { root } = await render(EmployerJobSeekerPage, 'r-1');

    expect(api.jobSeeker).toHaveBeenCalledWith('r-1');
    expect(root.querySelector('h1')?.textContent).toContain('Forklift Operator');
    const preview = root.querySelector('br-resume-preview')!;
    expect(preview.textContent).toContain('Job seeker');
    expect(preview.textContent).not.toContain('Your Name');
    expect(preview.textContent).not.toContain('Phone');
    expect(preview.textContent).not.toContain('References');
  });

  it('asks BlueRise for the person, with a note', async () => {
    api.jobSeeker.mockResolvedValue({
      id: 'r-1',
      resume: { title: 'Picker' },
      updatedAt: '2026-12-20T10:00:00.000Z',
      request: null,
    });
    api.requestCandidate.mockResolvedValue({
      note: 'Night shift',
      requestedAt: '2026-12-20T12:00:00.000Z',
    });
    const { fixture, root } = await render(EmployerJobSeekerPage, 'r-1');

    root.querySelector<HTMLTextAreaElement>('#request-note')!.value = 'Night shift';
    root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(root.textContent).toContain('You asked BlueRise for this person');
    });
    expect(api.requestCandidate).toHaveBeenCalledWith('r-1', 'Night shift');
    expect(root.textContent).toContain('Your note: Night shift');
  });

  it('shows an earlier request instead of the form', async () => {
    api.jobSeeker.mockResolvedValue({
      id: 'r-1',
      resume: { title: 'Picker' },
      updatedAt: '2026-12-20T10:00:00.000Z',
      request: { note: '', requestedAt: '2026-12-19T12:00:00.000Z' },
    });
    const { root } = await render(EmployerJobSeekerPage, 'r-1');
    expect(root.textContent).toContain('You asked BlueRise for this person');
    expect(root.querySelector('#request-note')).toBeNull();
  });

  it('says so when the request is not sent', async () => {
    api.jobSeeker.mockResolvedValue({
      id: 'r-1',
      resume: { title: 'Picker' },
      updatedAt: '2026-12-20T10:00:00.000Z',
      request: null,
    });
    api.requestCandidate.mockRejectedValue(new Error('offline'));
    const { fixture, root } = await render(EmployerJobSeekerPage, 'r-1');
    root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(root.querySelector('#request-error')?.textContent).toContain(
        'Your request was not sent.',
      );
    });
  });
});
