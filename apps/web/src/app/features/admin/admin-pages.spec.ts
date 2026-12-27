import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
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
    location: 'Newark, NJ',
    country: 'US',
    state: 'NJ',
    category: 'Restaurant & Food Service',
    positionType: 'Line Cook',
    videoLink: n === 1 ? 'https://youtu.be/abc' : '',
    hasPhoto: n === 1,
    updatedAt: '2026-12-15T18:30:00.000Z',
  };
}

describe('AdminResumesPage', () => {
  const service = {
    list: vi.fn(),
    countryCounts: vi.fn(),
    stateCounts: vi.fn(),
    cityCounts: vi.fn(),
    get: vi.fn(),
    photo: vi.fn(),
  };

  async function render(url = '') {
    TestBed.configureTestingModule({
      imports: [AdminResumesPage],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        { provide: AdminResumeService, useValue: service },
      ],
    });
    if (url) await TestBed.inject(Router).navigateByUrl(url);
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
    service.countryCounts.mockReset();
    service.stateCounts.mockReset();
    service.cityCounts.mockReset();
    service.countryCounts.mockResolvedValue({
      countries: [
        { country: 'US', count: 13 },
        { country: 'IN', count: 3 },
      ],
      noCountry: 1,
      total: 17,
    });
  });

  const button = (root: HTMLElement, text: string) =>
    [...root.querySelectorAll('button')].find((b) => b.textContent?.includes(text))!;

  it('opens the globe; picking the US shows its states, and a state lists only that state', async () => {
    service.list.mockResolvedValue({ items: [summary(1)], total: 1 });
    service.stateCounts.mockResolvedValue({
      states: [
        { state: 'NY', count: 6 },
        { state: 'NJ', count: 5 },
        { state: 'TX', count: 2 },
      ],
      noState: 0,
      total: 13,
    });
    const { fixture, root } = await render();
    // The map shows first, with the list under it.
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(root.querySelector('br-world-globe')).not.toBeNull();
    });
    expect(root.textContent).toContain('Newark, NJ');
    expect(button(root, 'Hide map').getAttribute('aria-expanded')).toBe('true');
    expect(service.countryCounts).toHaveBeenCalledTimes(1);
    expect(service.stateCounts).not.toHaveBeenCalled();
    expect(root.textContent).toContain('17 saved resumes');

    // Countries are also listed as buttons under the globe.
    button(root, 'United States').click();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(root.querySelector('br-us-state-map')).not.toBeNull();
    });
    // The globe stays, small, in the corner.
    expect(root.querySelector('.admin__world--focused br-world-globe')).not.toBeNull();
    expect(root.querySelector('.admin__map-title')?.textContent).toContain(
      'United States',
    );
    expect(TestBed.inject(Router).url).toBe('/?country=US#admin-map-top');
    expect(service.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ country: 'US', state: undefined }),
    );

    // New Jersey is small, so it is picked from its labelled box beside the map.
    root
      .querySelector<SVGElement>('.map__callout[data-state="NJ"]')!
      .dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(service.list).toHaveBeenLastCalledWith(
        expect.objectContaining({ country: 'US', state: 'NJ', offset: 0 }),
      );
    });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(root.querySelector('.admin__filter')?.textContent).toContain(
      'New Jersey, United States',
    );
    // The address ends with #admin-results, so the router scrolls down to the list.
    expect(TestBed.inject(Router).url).toBe('/?country=US&state=NJ#admin-results');

    // Picking a job category applies at once, to the list and to the map's numbers.
    const category = root.querySelector<HTMLSelectElement>('#admin-category')!;
    category.value = 'Warehouse & Logistics';
    category.dispatchEvent(new Event('change'));
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(service.stateCounts).toHaveBeenLastCalledWith('Warehouse & Logistics');
      expect(service.countryCounts).toHaveBeenLastCalledWith('Warehouse & Logistics');
      expect(root.textContent).toContain('in Warehouse & Logistics');
    });
    expect(service.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ state: 'NJ', category: 'Warehouse & Logistics' }),
    );

    button(root, 'Show all places').click();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(root.querySelector('.admin__filter')).toBeNull();
    });
    expect(service.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ country: undefined, state: undefined }),
    );
  });

  it('picking another country shows its cities, and a city lists only that city', async () => {
    service.list.mockResolvedValue({ items: [summary(1)], total: 1 });
    service.cityCounts.mockResolvedValue({
      cities: [
        { city: 'Pune', count: 2 },
        { city: 'Delhi', count: 1 },
      ],
      noCity: 0,
      total: 3,
    });
    const { fixture, root } = await render('/?map=1&country=IN');
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(root.querySelector('br-country-map')).not.toBeNull();
    });
    expect(service.cityCounts).toHaveBeenCalledWith('IN', '');
    expect(service.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ country: 'IN', city: undefined }),
    );
    expect(root.querySelector('.admin__map-title')?.textContent).toContain('India');

    button(root, 'Pune').click();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(service.list).toHaveBeenLastCalledWith(
        expect.objectContaining({ country: 'IN', city: 'Pune' }),
      );
    });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(root.querySelector('.admin__filter')?.textContent).toContain('Pune, India');

    button(root, 'All countries').click();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(root.querySelector('br-country-map')).toBeNull();
    });
    expect(root.querySelector('.admin__world--focused')).toBeNull();
    expect(TestBed.inject(Router).url).toBe('/?map=1#admin-map-top');

    // Hiding the map is remembered in the address, and the list stays.
    button(root, 'Hide map').click();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(root.querySelector('br-world-globe')).toBeNull();
    });
    expect(TestBed.inject(Router).url).toBe('/?map=0');
    expect(button(root, 'World map').getAttribute('aria-expanded')).toBe('false');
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
    expect(root.textContent).not.toContain('Load more');
  });

  it('searches by text and category from the first page', async () => {
    service.list.mockResolvedValue({ items: [], total: 0 });
    const { fixture, root } = await render();

    root.querySelector<HTMLInputElement>('#admin-q')!.value = ' maria ';
    root.querySelector<HTMLSelectElement>('#admin-category')!.value =
      'Warehouse & Logistics';
    root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await fixture.whenStable();

    expect(service.list).toHaveBeenLastCalledWith({
      q: 'maria',
      category: 'Warehouse & Logistics',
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
