import { provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { EmployerCompany, EmployerMember } from '@bluerise/shared-types';

import { EmployerCompanyService } from '../../core/api/employer.service';
import { AuthService } from '../../core/auth/auth.service';
import { EmployerCompanyPage } from './employer-company-page';

const COMPANY: EmployerCompany = {
  companyCode: 'BR-7K3Q9M',
  companyName: 'Acme Logistics',
  industry: 'Warehouse & Logistics',
  companySize: '51-200',
  website: 'https://acme.com',
  phoneCountry: 'US',
  phone: '2015550148',
  city: 'Newark',
  state: 'NJ',
  about: null,
  emailDomain: 'acme.com',
  domainStatus: 'on',
  createdAt: '2026-12-20T10:00:00.000Z',
  updatedAt: '2026-12-20T10:00:00.000Z',
};

const MARIA: EmployerMember = {
  id: 'm-1',
  name: 'Maria Lopez',
  loginEmail: 'maria@yahoo.com',
  workEmail: null,
  status: 'pending',
  method: 'employer_approval',
  requestedAt: '2026-12-20T10:00:00.000Z',
  confirmedAt: null,
};

async function setup(company: EmployerCompany | null, members: EmployerMember[] = []) {
  const api = {
    company: vi.fn().mockResolvedValue(company),
    saveCompany: vi.fn().mockResolvedValue(COMPANY),
    members: vi.fn().mockResolvedValue(members),
    approve: vi.fn().mockResolvedValue({ ...MARIA, status: 'active' }),
    removeMember: vi.fn().mockResolvedValue(undefined),
  };
  const auth = {
    profile: signal({ companyName: 'Acme Logistics', accountType: 'employer' }),
  };
  TestBed.configureTestingModule({
    imports: [EmployerCompanyPage],
    providers: [
      provideZonelessChangeDetection(),
      provideRouter([]),
      { provide: EmployerCompanyService, useValue: api },
      { provide: AuthService, useValue: auth },
    ],
  });
  const fixture = TestBed.createComponent(EmployerCompanyPage);
  await fixture.whenStable();
  return { fixture, root: fixture.nativeElement as HTMLElement, api };
}

describe('EmployerCompanyPage', () => {
  it('starts a new profile from the sign-up company name and creates it', async () => {
    const { fixture, root, api } = await setup(null);

    expect(root.querySelector('h1')?.textContent).toContain(
      'Create your company profile',
    );
    expect(root.querySelector<HTMLInputElement>('#company-name')?.value).toBe(
      'Acme Logistics',
    );

    root.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    expect(api.saveCompany).toHaveBeenCalledWith(
      expect.objectContaining({
        companyName: 'Acme Logistics',
        website: null,
        phone: null,
      }),
    );
    expect(root.textContent).toContain('BR-7K3Q9M');
    expect(root.textContent).toContain('Share the company code below');
  });

  it('shows the company code, the domain check and people asking to join', async () => {
    const { fixture, root, api } = await setup(COMPANY, [MARIA]);

    expect(root.textContent).toContain('BR-7K3Q9M');
    expect(root.textContent).toContain('@acme.com');
    expect(root.textContent).toContain('Asking to join (1)');
    expect(root.textContent).toContain('Maria Lopez');
    expect(root.querySelector<HTMLInputElement>('#company-phone')?.value).toBe(
      '201-555-0148',
    );

    const approve = [...root.querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === 'Approve',
    )!;
    approve.click();
    await fixture.whenStable();
    expect(api.approve).toHaveBeenCalledWith('m-1');
    expect(api.members).toHaveBeenCalledTimes(2);
  });

  it('links each approved person to their resume, and to the job seekers list', async () => {
    const { fixture, root } = await setup(COMPANY, [
      { ...MARIA, status: 'active', confirmedAt: '2026-12-20T11:00:00.000Z' },
    ]);
    fixture.detectChanges();

    const view = [...root.querySelectorAll('a')].find((a) =>
      a.textContent?.includes('View resume'),
    );
    expect(view?.getAttribute('href')).toBe('/employer/people/m-1');
    expect(root.querySelector('a[href="/employer/job-seekers"]')).not.toBeNull();
  });
});
