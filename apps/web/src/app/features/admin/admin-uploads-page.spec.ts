import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { AdminUploadSummary } from '@bluerise/shared-types';

import { AdminResumeService } from '../../core/api/admin-resume.service';
import { AdminUploadsPage } from './admin-uploads-page';

const ITEM: AdminUploadSummary = {
  id: 'u-1',
  fileName: 'maria.pdf',
  name: 'Maria Lopez',
  email: 'maria@example.com',
  phone: '(201) 555-0148',
  title: 'Forklift Operator',
  city: 'Newark',
  uploadedAt: '2026-12-20T10:00:00.000Z',
  invitedAt: null,
  profileComplete: false,
  companyId: 'c-1',
  company: 'Acme Logistics',
};

describe('AdminUploadsPage', () => {
  const service = { uploads: vi.fn(), companies: vi.fn() };

  async function render() {
    TestBed.configureTestingModule({
      imports: [AdminUploadsPage],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        { provide: AdminResumeService, useValue: service },
      ],
    });
    const fixture = TestBed.createComponent(AdminUploadsPage);
    const root = fixture.nativeElement as HTMLElement;
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(root.textContent).not.toContain('Loading resumes');
      expect(root.querySelector('#uploads-company')?.textContent).toContain('Acme');
    });
    return { fixture, root };
  }

  beforeEach(() => {
    service.uploads.mockReset().mockResolvedValue({ items: [ITEM], total: 1 });
    service.companies
      .mockReset()
      .mockResolvedValue([{ id: 'c-1', name: 'Acme Logistics', uploads: 1 }]);
  });

  it('lists uploaded resumes with company, contact and a link to each', async () => {
    const { root } = await render();
    const row = root.querySelector('tbody tr')!;
    expect(row.querySelector('a.admin__name')?.getAttribute('href')).toBe(
      '/admin/uploads/u-1',
    );
    expect(row.textContent).toContain('Acme Logistics');
    expect(row.querySelector('a[href="mailto:maria@example.com"]')).not.toBeNull();
    expect(root.querySelector('nav a[href="/admin/resumes"]')).not.toBeNull();
  });

  it('filters by company straight away', async () => {
    const { fixture, root } = await render();
    const select = root.querySelector<HTMLSelectElement>('#uploads-company')!;
    select.value = 'c-1';
    select.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(service.uploads).toHaveBeenLastCalledWith(
      expect.objectContaining({ company: 'c-1', offset: 0 }),
    );
  });
});
