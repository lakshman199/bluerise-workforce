import { type Type, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import type { TalentPoolDetail, TalentPoolSummary } from '@bluerise/shared-types';

import { TalentPoolService } from '../../core/api/talent-pool.service';
import { AdminResumePage } from '../admin/admin-resume-page';
import { AdminResumeService } from '../../core/api/admin-resume.service';
import { JobSeekersPage } from '../employer/job-seekers-page';
import { TalentPoolEntryPage } from './talent-pool-entry-page';
import { TalentPoolPage } from './talent-pool-page';

const SUMMARY: TalentPoolSummary = {
  id: 'p-1',
  name: 'Raj Patel',
  email: 'raj@example.com',
  phone: '(201) 555-0100',
  city: 'Newark',
  stateProvince: 'NJ',
  country: 'United States',
  roles: ['warehouse', 'other'],
  roleOther: 'Welder',
  workStatus: 'looking',
  jobType: 'full',
  hasResume: true,
  submittedAt: '2026-12-20T10:00:00.000Z',
};

const DETAIL: TalentPoolDetail = {
  ...SUMMARY,
  titlePrefix: 'Mr.',
  firstName: 'Raj',
  middleName: null,
  lastName: 'Patel',
  preferredName: null,
  addressLine1: '1 Main St',
  addressLine2: null,
  postalCode: '07102',
  experienceYears: 3,
  expectedHourlyPay: 20,
  certifications: ['forklift'],
  certificationOther: null,
  languages: 'English, Hindi',
  days: [],
  shifts: [],
  earliestStart: null,
  travelMiles: 10,
  hasCar: true,
  workAuthorized: true,
  resumeFileName: 'raj.pdf',
};

describe('Talent pool and job seeker pages', () => {
  const api = {
    list: vi.fn(),
    find: vi.fn(),
    resume: vi.fn(),
    jobSeekers: vi.fn(),
    jobSeeker: vi.fn(),
    jobSeekerPhoto: vi.fn(),
  };

  async function render<T>(component: Type<T>, data: Record<string, unknown>, id = '') {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [component],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        { provide: TalentPoolService, useValue: api },
        { provide: AdminResumeService, useValue: { get: vi.fn(), photo: vi.fn() } },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { data, paramMap: new Map([['id', id]]) } },
        },
      ],
    });
    const fixture = TestBed.createComponent(component);
    const root = fixture.nativeElement as HTMLElement;
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(root.textContent).not.toMatch(/Loading/);
    });
    return { fixture, root };
  }

  beforeEach(() => {
    for (const fn of Object.values(api)) fn.mockReset();
    api.list.mockResolvedValue({ items: [SUMMARY], total: 1 });
    api.find.mockResolvedValue(DETAIL);
  });

  it('lists the talent pool for employers, with employer tabs and links', async () => {
    const { root } = await render(TalentPoolPage, { audience: 'employer' });

    expect(api.list).toHaveBeenCalledWith('employer', expect.objectContaining({ q: '' }));
    expect(root.textContent).toContain('1 person');
    expect(root.textContent).toContain('Warehouse, Other: Welder');
    expect(root.textContent).toContain('Newark, NJ, United States');
    expect(root.querySelector('a[href="/employer/talent-pool/p-1"]')).not.toBeNull();
    const tabs = [...root.querySelectorAll('.admin__nav a')].map((a) =>
      a.getAttribute('href'),
    );
    expect(tabs).toEqual(['/employer', '/employer/job-seekers', '/employer/talent-pool']);
    expect(
      root.querySelector('.admin__nav a[aria-current="page"]')?.textContent?.trim(),
    ).toBe('Talent pool');
  });

  it('lists the talent pool for admins through the admin routes', async () => {
    const { root } = await render(TalentPoolPage, { audience: 'admin' });
    expect(api.list).toHaveBeenCalledWith('admin', expect.anything());
    expect(root.querySelector('a[href="/admin/talent-pool/p-1"]')).not.toBeNull();
    expect(root.querySelector('.admin__nav a[href="/admin/uploads"]')).not.toBeNull();
  });

  it('shows one person in full and downloads their resume file', async () => {
    api.resume.mockResolvedValue(new Blob(['%PDF']));
    URL.createObjectURL = vi.fn(() => 'blob:resume');
    URL.revokeObjectURL = vi.fn();
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});
    const { fixture, root } = await render(
      TalentPoolEntryPage,
      { audience: 'employer' },
      'p-1',
    );

    expect(api.find).toHaveBeenCalledWith('employer', 'p-1');
    expect(root.querySelector('h1')?.textContent).toContain('Mr. Raj Patel');
    expect(root.textContent).toContain('1 Main St, Newark, NJ, 07102, United States');
    expect(root.textContent).toContain('Forklift');

    [...root.querySelectorAll('button')]
      .find((b) => b.textContent?.includes('Download resume'))!
      .click();
    await fixture.whenStable();
    expect(api.resume).toHaveBeenCalledWith('employer', 'p-1');
    expect(click).toHaveBeenCalled();
    click.mockRestore();
  });

  it('lists saved BlueRise resumes for employers', async () => {
    api.jobSeekers.mockResolvedValue({
      items: [
        {
          id: 'r-1',
          name: 'Maria Lopez',
          email: 'maria@example.com',
          phone: '',
          title: 'Forklift Operator',
          location: 'Newark, NJ',
          country: 'US',
          state: 'NJ',
          category: 'Warehouse & Logistics',
          positionType: 'Forklift Operator',
          videoLink: '',
          hasPhoto: false,
          updatedAt: '2026-12-20T10:00:00.000Z',
        },
      ],
      total: 1,
    });
    const { root } = await render(JobSeekersPage, {});
    expect(root.textContent).toContain('Maria Lopez');
    expect(root.querySelector('a[href="/employer/job-seekers/r-1"]')).not.toBeNull();
  });

  it('opens a saved resume for employers through the employer route', async () => {
    api.jobSeeker.mockResolvedValue({
      id: 'r-1',
      resume: { first: 'Maria', last: 'Lopez' },
      updatedAt: '2026-12-20T10:00:00.000Z',
      hasPhoto: false,
    });
    const { root } = await render(AdminResumePage, { audience: 'employer' }, 'r-1');
    expect(api.jobSeeker).toHaveBeenCalledWith('r-1');
    expect(root.querySelector('a[href="/employer/job-seekers"]')).not.toBeNull();
    expect(root.textContent).not.toContain('Admin only');
  });
});
