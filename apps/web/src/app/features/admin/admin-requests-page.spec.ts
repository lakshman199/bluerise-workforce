import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { AdminCandidateRequest } from '@bluerise/shared-types';

import { AdminResumeService } from '../../core/api/admin-resume.service';
import { AdminRequestsPage } from './admin-requests-page';

const REQUEST: AdminCandidateRequest = {
  id: 'q-1',
  status: 'new',
  note: 'Night shift picker',
  requestedAt: '2026-12-20T10:00:00.000Z',
  updatedAt: '2026-12-20T10:00:00.000Z',
  requestedByEmail: 'raj@boltfreight.com',
  company: {
    name: 'Bolt Freight',
    phoneCountry: 'US',
    phone: '2015550148',
    website: 'https://boltfreight.com',
    city: 'Newark',
    state: 'NJ',
  },
  jobSeeker: {
    resumeId: 'r-1',
    name: 'Daniel Reyes',
    email: 'daniel@gmail.com',
    phone: '201-555-0199',
    title: 'Picker',
  },
};

describe('AdminRequestsPage', () => {
  const service = { candidateRequests: vi.fn(), setRequestStatus: vi.fn() };

  async function render() {
    TestBed.configureTestingModule({
      imports: [AdminRequestsPage],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        { provide: AdminResumeService, useValue: service },
      ],
    });
    const fixture = TestBed.createComponent(AdminRequestsPage);
    const root = fixture.nativeElement as HTMLElement;
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(root.textContent).not.toContain('Loading requests');
    });
    return { fixture, root };
  }

  beforeEach(() => {
    service.candidateRequests.mockReset();
    service.setRequestStatus.mockReset();
  });

  it('shows the real job seeker and the employer for each request', async () => {
    service.candidateRequests.mockResolvedValue({ items: [REQUEST], total: 1 });
    const { root } = await render();

    const row = root.querySelector('tbody tr')!;
    expect(row.querySelector('a.admin__name')?.getAttribute('href')).toBe(
      '/admin/resumes/r-1',
    );
    expect(row.querySelector('a[href="mailto:daniel@gmail.com"]')).not.toBeNull();
    expect(row.querySelector('a[href="mailto:raj@boltfreight.com"]')).not.toBeNull();
    expect(row.textContent).toContain('+1 201-555-0148');
    expect(row.textContent).toContain('Newark, NJ');
    expect(row.textContent).toContain('Night shift picker');
  });

  it('filters by status and saves a new status', async () => {
    service.candidateRequests.mockResolvedValue({ items: [REQUEST], total: 1 });
    service.setRequestStatus.mockResolvedValue({ ...REQUEST, status: 'contacted' });
    const { fixture, root } = await render();

    const filter = root.querySelector<HTMLSelectElement>('#requests-status')!;
    filter.value = 'new';
    filter.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(service.candidateRequests).toHaveBeenLastCalledWith(
      expect.objectContaining({ status: 'new', offset: 0 }),
    );

    const status = root.querySelector<HTMLSelectElement>('#status-q-1')!;
    status.value = 'contacted';
    status.dispatchEvent(new Event('change'));
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(root.textContent).toContain('Status set to Contacted.');
    });
    expect(service.setRequestStatus).toHaveBeenCalledWith('q-1', 'contacted');
  });

  it('says when a job seeker deleted their resume', async () => {
    service.candidateRequests.mockResolvedValue({
      items: [{ ...REQUEST, jobSeeker: null }],
      total: 1,
    });
    const { root } = await render();
    expect(root.textContent).toContain('Resume deleted');
  });
});
