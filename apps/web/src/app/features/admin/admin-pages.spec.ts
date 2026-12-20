import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import type { AdminResumeSummary } from '@bluerise/shared-types';

import { AdminResumeService } from '../../core/api/admin-resume.service';
import { AdminResumePage } from './admin-resume-page';
import { AdminResumesPage } from './admin-resumes-page';

function summary(n: number): AdminResumeSummary {
  return {
    id: `id-${n}`,
    name: `Person ${n}`,
    email: `p${n}@example.com`,
    phone: '201-555-0148',
    title: 'Line Cook',
    category: 'Restaurant & Food Service',
    positionType: 'Line Cook',
    videoLink: n === 1 ? 'https://youtu.be/abc' : '',
    hasPhoto: n === 1,
    updatedAt: '2026-12-15T18:30:00.000Z',
    company: n === 1 ? 'Acme Logistics' : null,
  };
}

describe('AdminResumesPage', () => {
  const service = { list: vi.fn(), get: vi.fn(), photo: vi.fn(), companies: vi.fn() };

  async function render() {
    TestBed.configureTestingModule({
      imports: [AdminResumesPage],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        { provide: AdminResumeService, useValue: service },
      ],
    });
    const fixture = TestBed.createComponent(AdminResumesPage);
    await fixture.whenStable();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(service.list).toHaveBeenCalled();
    });
    await fixture.whenStable();
    return { fixture, root: fixture.nativeElement as HTMLElement };
  }

  beforeEach(() => {
    service.list.mockReset();
    service.companies
      .mockReset()
      .mockResolvedValue([{ id: 'c-1', name: 'Acme Logistics', people: 3 }]);
  });

  it('lists companies by name in the Company filter and applies it straight away', async () => {
    service.list.mockResolvedValue({ items: [], total: 0 });
    const { fixture, root } = await render();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(root.querySelector('#admin-company')?.textContent).toContain(
        'Acme Logistics (3)',
      );
    });

    const select = root.querySelector<HTMLSelectElement>('#admin-company')!;
    select.value = 'c-1';
    select.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(service.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ company: 'c-1', offset: 0 }),
    );
  });

  it('lists saved resumes with links, contact, video and photo', async () => {
    service.list.mockResolvedValue({ items: [summary(1), summary(2)], total: 2 });
    const { root } = await render();

    expect(root.textContent).toContain('2 resumes');
    const rows = root.querySelectorAll('tbody tr');
    expect(rows).toHaveLength(2);
    expect(rows[0]!.querySelector('a.admin__name')?.getAttribute('href')).toBe(
      '/admin/resumes/id-1',
    );
    expect(rows[0]!.querySelector('a[href="mailto:p1@example.com"]')).not.toBeNull();
    expect(rows[0]!.querySelector('a[href="https://youtu.be/abc"]')).not.toBeNull();
    expect(rows[0]!.textContent).toContain('Yes');
    expect(rows[1]!.textContent).toContain('No');
    expect(rows[0]!.textContent).toContain('Acme Logistics');
    expect(root.textContent).not.toContain('Load more');
  });

  it('searches by text and category from the first page', async () => {
    service.list.mockResolvedValue({ items: [], total: 0 });
    const { fixture, root } = await render();

    root.querySelector<HTMLInputElement>('#admin-q')!.value = ' maria ';
    root.querySelector<HTMLSelectElement>('#admin-category')!.value =
      'Warehouse & Logistics';
    root.querySelector<HTMLSelectElement>('#admin-company')!.value = 'none';
    root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await fixture.whenStable();

    expect(service.list).toHaveBeenLastCalledWith({
      q: 'maria',
      category: 'Warehouse & Logistics',
      company: 'none',
      limit: 25,
      offset: 0,
    });
    fixture.detectChanges();
    expect(root.textContent).toContain('No saved resumes match this search.');
  });

  it('loads more after the first page', async () => {
    service.list.mockResolvedValueOnce({ items: [summary(1)], total: 2 });
    service.list.mockResolvedValueOnce({ items: [summary(2)], total: 2 });
    const { fixture, root } = await render();

    [...root.querySelectorAll('button')]
      .find((b) => b.textContent?.includes('Load more'))!
      .click();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(root.querySelectorAll('tbody tr')).toHaveLength(2);
    });
    expect(service.list).toHaveBeenLastCalledWith(expect.objectContaining({ offset: 1 }));
  });

  it('says so when the list cannot be loaded', async () => {
    service.list.mockRejectedValue(new Error('offline'));
    const { fixture, root } = await render();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(root.querySelector('[role="alert"]')?.textContent).toContain(
        'The resumes could not be loaded.',
      );
    });
  });
});

describe('AdminResumePage', () => {
  const service = { list: vi.fn(), get: vi.fn(), photo: vi.fn() };

  async function render() {
    TestBed.configureTestingModule({
      imports: [AdminResumePage],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        { provide: AdminResumeService, useValue: service },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: new Map([['id', 'id-1']]) } },
        },
      ],
    });
    const fixture = TestBed.createComponent(AdminResumePage);
    const root = fixture.nativeElement as HTMLElement;
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(root.textContent).not.toContain('Loading resume');
    });
    return { fixture, root };
  }

  it('shows the resume in the BlueRise layout, with email, video and photo', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:photo');
    URL.revokeObjectURL = vi.fn();
    service.get.mockResolvedValue({
      id: 'id-1',
      resume: {
        first: 'Maria',
        last: 'Lopez',
        email: 'maria@example.com',
        videoLink: 'youtu.be/abc',
      },
      updatedAt: '2026-12-15T18:30:00.000Z',
      hasPhoto: true,
    });
    service.photo.mockResolvedValue(new Blob(['x'], { type: 'image/jpeg' }));
    const { fixture, root } = await render();

    expect(service.get).toHaveBeenCalledWith('id-1');
    expect(root.querySelector('h1')?.textContent).toContain('Maria Lopez');
    expect(root.querySelector('a[href="mailto:maria@example.com"]')).not.toBeNull();
    expect(root.querySelector('a[href="https://youtu.be/abc"]')).not.toBeNull();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(
        root.querySelector<HTMLImageElement>('br-resume-preview img[alt="Profile photo"]')
          ?.src,
      ).toBe('blob:photo');
    });
  });

  it('says so when the resume cannot be loaded', async () => {
    service.get.mockRejectedValue(new Error('gone'));
    const { root } = await render();
    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      'This resume could not be loaded.',
    );
  });
});
