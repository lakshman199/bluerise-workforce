import { provideZonelessChangeDetection, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { EmployerSharedResume, SavedResume } from '@bluerise/shared-types';

import { ResumeParserService } from '../../../core/api/resume-parser.service';
import { SavedResumeService } from '../../../core/api/saved-resume.service';
import { AuthService } from '../../../core/auth/auth.service';

import { ResumeTextExtractor } from './resume-text-extractor.service';
import { makeQrCode } from './qr-code';
import { sampleResume } from './resume-builder-data';
import { ResumeBuilderPage } from './resume-builder-page';

/** A pretend login: signed out unless a test says otherwise. */
function fakeAuth(signedIn: boolean) {
  return {
    isSignedIn: signal(signedIn).asReadonly(),
    whenReady: () => Promise.resolve(),
  };
}

function fakeSavedResumes(
  saved: SavedResume | null = null,
  photo: Blob | null = null,
  fromEmployer: EmployerSharedResume | null = null,
) {
  return {
    load: vi.fn(() => Promise.resolve(saved)),
    loadFromEmployer: vi.fn(() => Promise.resolve(fromEmployer)),
    save: vi.fn((resume: object) =>
      Promise.resolve({
        resume: resume as Record<string, unknown>,
        updatedAt: '2026-12-15T18:30:00.000Z',
        hasPhoto: saved?.hasPhoto ?? false,
      }),
    ),
    remove: vi.fn(() => Promise.resolve()),
    savePhoto: vi.fn((_photo: Blob) => Promise.resolve()),
    loadPhoto: vi.fn(() => Promise.resolve(photo)),
    removePhoto: vi.fn(() => Promise.resolve()),
  };
}

/** A tiny saved JPEG, as the API would send it back. */
const SAVED_JPEG = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], {
  type: 'image/jpeg',
});

describe('ResumeBuilderPage', () => {
  let fixture: ComponentFixture<ResumeBuilderPage>;
  let root: HTMLElement;
  let savedResumes: ReturnType<typeof fakeSavedResumes>;

  async function setUp(
    signedIn = false,
    saved: SavedResume | null = null,
    photo: Blob | null = null,
    fromEmployer: EmployerSharedResume | null = null,
  ) {
    TestBed.resetTestingModule();
    savedResumes = fakeSavedResumes(saved, photo, fromEmployer);
    TestBed.configureTestingModule({
      imports: [ResumeBuilderPage],
      providers: [
        provideZonelessChangeDetection(),
        {
          provide: ResumeParserService,
          useValue: { parse: vi.fn().mockResolvedValue(null) },
        },
        provideRouter([{ path: 'log-in', children: [] }]),
        { provide: AuthService, useValue: fakeAuth(signedIn) },
        { provide: SavedResumeService, useValue: savedResumes },
      ],
    });
    fixture = TestBed.createComponent(ResumeBuilderPage);
    root = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  }

  beforeEach(async () => {
    sessionStorage.clear();
    await setUp();
  });

  afterEach(() => vi.restoreAllMocks());

  const preview = () => root.querySelector<HTMLElement>('br-resume-preview')!;
  const previewText = () => preview().textContent ?? '';
  const button = (label: string) =>
    [...root.querySelectorAll<HTMLButtonElement>('button')].find(
      (b) => b.textContent?.trim() === label,
    )!;

  const click = async (label: string) => {
    button(label).click();
    await fixture.whenStable();
  };

  const openSection = async (title: string) => {
    const toggle = [
      ...root.querySelectorAll<HTMLButtonElement>('.builder__section-toggle'),
    ].find((b) => b.textContent?.includes(title))!;
    if (toggle.getAttribute('aria-expanded') !== 'true') {
      toggle.click();
      await fixture.whenStable();
    }
  };

  const type = async (selector: string, value: string) => {
    const input = root.querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  };

  const upload = async (selector: string, file: File) => {
    if (selector === '#rb-upload') await openSection('Upload Resume');
    const input = root.querySelector<HTMLInputElement>(selector)!;
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    input.dispatchEvent(new Event('change'));
    await fixture.whenStable();
  };

  it('keeps one toolbar, editor and preview and resets the pane on document changes', async () => {
    const pane = root.querySelector<HTMLElement>('.builder__preview')!;
    for (const action of ['Fill sample', 'Preview Mode', 'Back to editor', 'Clear all']) {
      pane.scrollTop = 220;
      await click(action);
      expect(pane.scrollTop).toBe(0);
      for (const selector of [
        '.builder__bar',
        '.builder__crumbs',
        'h1',
        '.builder__actions',
        '.builder__preview',
        'br-resume-preview',
      ])
        expect(root.querySelectorAll(selector)).toHaveLength(1);
      const editing = action !== 'Preview Mode';
      expect(root.querySelectorAll('.builder__form')).toHaveLength(editing ? 1 : 0);
      expect(root.querySelectorAll('.builder__section-toggle')).toHaveLength(
        editing ? 10 : 0,
      );
    }
  });
  it('puts optional upload before all nine original sections and skips to personal details', async () => {
    const sections = root.querySelectorAll('.builder__section-toggle');
    expect(sections.length).toBe(10);
    expect(sections[0].textContent).toContain('Upload Resume');
    await openSection('Upload Resume');
    await click('Skip this step and build one from scratch.');
    expect(document.activeElement).toBe(sections[1]);
    await type('#rb-first', 'Manual');
    expect(previewText()).toContain('Manual');
  });
  it('imports locally into the editable preview without automatically saving or switching modes', async () => {
    const text =
      'Alex Walker\nalex@example.com\nExperience\nSoftware Engineer | Example Labs | Jan 2020 - Present';
    vi.spyOn(TestBed.inject(ResumeTextExtractor), 'extract').mockResolvedValue(text);
    await type('#rb-first', 'Manual');
    await upload('#rb-upload', new File(['pdf'], 'test.pdf'));
    expect(previewText()).toContain('Example Labs');
    expect(previewText()).toContain('Manual Walker');
    await type('#rb-first', 'Edited');
    await type('#rb-email', '');
    await upload('#rb-upload', new File(['docx'], 'next.docx'));
    expect(previewText()).toContain('Edited Walker');
    expect(previewText()).not.toContain('alex@example.com');
    expect(fixture.componentInstance['resume']().jobs.length).toBe(1);
    expect(savedResumes.save).not.toHaveBeenCalled();
    expect(root.querySelector('#rb-first')).not.toBeNull();
  });
  it('cancels stale reads on removal and replacement', async () => {
    let finish!: (s: string) => void;
    const extract = vi
      .spyOn(TestBed.inject(ResumeTextExtractor), 'extract')
      .mockImplementation(() => new Promise((resolve) => (finish = resolve)));
    await upload('#rb-upload', new File(['x'], 'one.pdf'));
    const first = finish;
    await upload('#rb-upload', new File(['x'], 'two.docx'));
    expect(extract.mock.calls[0][1].aborted).toBe(true);
    await click('Remove');
    first('old@example.com');
    finish('new@example.com');
    await Promise.resolve();
    await fixture.whenStable();
    expect(fixture.componentInstance['resume']().email).toBe('');
  });
  it('allows manual building after an invalid, unsupported or unreadable file', async () => {
    const extract = vi
      .spyOn(TestBed.inject(ResumeTextExtractor), 'extract')
      .mockResolvedValue(null);
    await upload('#rb-upload', new File([], 'empty.pdf'));
    expect(extract).not.toHaveBeenCalled();
    await upload('#rb-upload', new File(['legacy'], 'legacy.doc'));
    expect(root.textContent).toContain("We couldn't read");
    await type('#rb-first', 'Manual');
    expect(previewText()).toContain('Manual');
  });
  it('removes demo skills when importing a candidate', async () => {
    await click('Fill sample');
    vi.spyOn(TestBed.inject(ResumeTextExtractor), 'extract').mockResolvedValue(
      'Alex Walker\nSkills: Rust, Docker',
    );
    await openSection('Upload Resume');
    await upload('#rb-upload', new File(['pdf'], 'demo.pdf'));
    expect(
      [...preview().querySelectorAll('.preview__chips li')].map((x) =>
        x.textContent?.trim(),
      ),
    ).toEqual(['Rust', 'Docker']);
    const r = fixture.componentInstance['resume']();
    expect(r.first).not.toBe('Daniel');
    expect(r.last).not.toBe('Rivera');
    expect(r).toMatchObject({
      category: '',
      positionType: '',
      modes: [],
      achievements: [],
      references: [],
      salaryMin: '',
      salaryMax: '',
    });
  });
  it('uses the latest builder state after analysis and preserves edits across uploads', async () => {
    const client = vi.mocked(TestBed.inject(ResumeParserService));
    const result = {
      firstName: 'Alex',
      lastName: 'Stone',
      professionalSummary: 'Building apps.',
      technicalSkills: ['TypeScript'],
      workExperience: [
        {
          jobTitle: 'Graduate Student Employee',
          employer: 'Example University',
          location: null,
          startDate: null,
          endDate: null,
          current: true,
          bullets: [],
        },
      ],
    };
    let finish!: (value: typeof result) => void;
    client.parse
      .mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)))
      .mockResolvedValueOnce({ ...result, firstName: 'Other', city: 'Austin' });
    vi.spyOn(TestBed.inject(ResumeTextExtractor), 'extract').mockResolvedValue(
      'partial header\nSkills: TypeScript',
    );
    await openSection('Upload Resume');
    await upload('#rb-upload', new File(['pdf'], 'first.pdf'));
    expect(root.textContent).toContain('Reading and analyzing');
    await openSection('Personal Information');
    await type('#rb-first', 'Edited');
    finish(result);
    await Promise.resolve();
    await fixture.whenStable();
    expectProgress(4);
    expect(previewText()).toContain('Edited Stone');
    await type('#rb-last', 'Changed');
    await openSection('Upload Resume');
    await upload('#rb-upload', new File(['docx'], 'next.docx'));
    expect(previewText()).toContain('Edited Changed');
    const state = fixture.componentInstance['resume']();
    expect(state.city).toBe('Austin');
    expect(state.jobs).toHaveLength(1);
    expect(state.skills).toHaveLength(1);
    expect(savedResumes.save).not.toHaveBeenCalled();
  });
  it('ignores a delayed parser response after replacement', async () => {
    const client = vi.mocked(TestBed.inject(ResumeParserService));
    let finish!: (value: { firstName: string }) => void;
    client.parse
      .mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)))
      .mockResolvedValueOnce({ firstName: 'New' });
    vi.spyOn(TestBed.inject(ResumeTextExtractor), 'extract').mockResolvedValue('partial');
    await openSection('Upload Resume');
    await upload('#rb-upload', new File(['one'], 'one.pdf'));
    await upload('#rb-upload', new File(['two'], 'two.pdf'));
    finish({ firstName: 'Old' });
    await Promise.resolve();
    await fixture.whenStable();
    expect(client.parse.mock.calls[0][1].aborted).toBe(true);
    expect(fixture.componentInstance['resume']().first).toBe('New');
    expectProgress(1);
  });

  function expectProgress(count: number) {
    expect(
      root.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow'),
    ).toBe(String(count * 10));
    const badges = root.querySelectorAll('.builder__weight');
    expect(badges).toHaveLength(10);
    expect(root.querySelectorAll('.builder__weight--done')).toHaveLength(count);
    for (const badge of badges) expect(badge.textContent).toContain('10%');
  }

  it('awards credit only for a successful read, independently of accordion state', async () => {
    vi.spyOn(TestBed.inject(ResumeTextExtractor), 'extract')
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce('alex@example.com');
    expectProgress(0);
    await openSection('Upload Resume');
    expectProgress(0);
    await upload('#rb-upload', new File(['bad'], 'bad.pdf'));
    expectProgress(0);
    await upload('#rb-upload', new File(['partial'], 'partial.docx'));
    expectProgress(1);
    expect(root.querySelector('#rb-sec-personal .builder__weight--done')).toBeNull();
    await openSection('Personal Information');
    expectProgress(1);
    root.querySelector<HTMLButtonElement>('#rb-sec-personal button')!.click();
    await fixture.whenStable();
    expectProgress(1);
    await openSection('Upload Resume');
    await click('Remove');
    expectProgress(0);
    expect(previewText()).toContain('alex@example.com');
  });

  it('awards credit for each completed autofilled section and responds to edits', async () => {
    vi.spyOn(TestBed.inject(ResumeTextExtractor), 'extract').mockResolvedValue(
      'Alex Walker\nWarrensburg, Missouri, United States\nalex@example.com | 660-238-5558\nSummary\nI build tools.\nSkills\nPython\nExperience\nSoftware Engineer | Example Labs | Jan 2020 - Present',
    );
    await openSection('Upload Resume');
    await upload('#rb-upload', new File(['sample'], 'sample.pdf'));
    expectProgress(5);
    await openSection('Personal Information');
    await type('#rb-first', '');
    expectProgress(4);
    await type('#rb-first', 'Alex');
    expectProgress(5);
  });

  it('reaches 90 percent without a file and 100 with a readable resume', async () => {
    vi.spyOn(TestBed.inject(ResumeTextExtractor), 'extract')
      .mockResolvedValueOnce('Existing resume')
      .mockResolvedValueOnce(null);
    // A completed candidate draft survives uploads. Fill sample is replaceable demo data.
    fixture.componentInstance['resume'].set({
      ...sampleResume(),
      videoLink: 'https://vimeo.com/123',
    });
    await fixture.whenStable();
    expectProgress(9);
    await openSection('Upload Resume');
    await upload('#rb-upload', new File(['sample'], 'sample.pdf'));
    expectProgress(10);
    await upload('#rb-upload', new File(['bad'], 'bad.pdf'));
    expectProgress(9);
  });

  it('opens empty, with the sample person as gray examples and a faded preview', async () => {
    expect(root.querySelector('h1')?.textContent).toContain('Resume Builder');
    const first = root.querySelector<HTMLInputElement>('#rb-first')!;
    expect(first.value).toBe('');
    expect(first.placeholder).toBe('e.g. Daniel');
    expect(root.querySelector<HTMLInputElement>('#rb-city')?.placeholder).toBe(
      'e.g. Jersey City',
    );
    expect(preview().querySelector('h2')?.textContent).toContain('Daniel Rivera');
    expect(root.querySelector('.builder__preview-doc--example')).not.toBeNull();
    expect(root.querySelector('.builder__example-note')?.textContent).toContain(
      'Example',
    );

    await type('#rb-first', 'Ana');

    expect(root.querySelector('.builder__preview-doc--example')).toBeNull();
    expect(root.querySelector('.builder__example-note')).toBeNull();
    expect(preview().querySelector('h2')?.textContent).toContain('Ana');
    expect(previewText()).not.toContain('Rivera');
  });

  it('Fill sample shows the whole sample person, including the video QR code', async () => {
    await click('Fill sample');

    expect(root.querySelector<HTMLInputElement>('#rb-first')?.value).toBe('Daniel');
    expect(root.querySelector<HTMLSelectElement>('#rb-state')?.value).toBe('NJ');
    expect(root.querySelector('.builder__preview-doc--example')).toBeNull();
    expect(preview().querySelector('h2')?.textContent).toContain('Daniel Rivera');
    expect(previewText()).toContain('Jersey City, NJ');
    expect(previewText()).toContain('Shift Supervisor · 7 years experience');
    expect(previewText()).toContain('$20 – $24 / hour');
    expect(previewText()).toContain('Food safety · Expert');
    expect(previewText()).toContain('Built with BlueRise');
    expect(
      preview().querySelector('svg[aria-label="QR code for the video introduction"]'),
    ).not.toBeNull();
    expect(root.querySelector('.builder__missing')).toBeNull();
  });

  it('asks for the country, and the state only in the US, and shows them on the resume', async () => {
    const pick = async (selector: string, value: string) => {
      const select = root.querySelector<HTMLSelectElement>(selector)!;
      select.value = value;
      select.dispatchEvent(new Event('change'));
      await fixture.whenStable();
    };
    const country = root.querySelector<HTMLSelectElement>('#rb-country')!;
    const countries = [...country.options].map((o) => o.value);
    // "Select a country…", the United States first, then every country by name.
    expect(countries.slice(0, 3)).toEqual(['', 'US', 'AF']);
    expect(countries.length).toBeGreaterThan(240);
    expect(root.querySelector('#rb-state')).toBeNull();

    await pick('#rb-country', 'US');
    const states = [...root.querySelector<HTMLSelectElement>('#rb-state')!.options];
    expect(states).toHaveLength(1 + 51);
    expect(states.map((o) => o.value)).toContain('DC');
    await type('#rb-city', 'Austin');
    await pick('#rb-state', 'TX');
    expect(previewText()).toContain('Austin, TX');

    // Another country hides and clears the state.
    await pick('#rb-country', 'CA');
    await type('#rb-city', 'Toronto');
    expect(root.querySelector('#rb-state')).toBeNull();
    expect(previewText()).toContain('Toronto, Canada');
    expect(previewText()).not.toContain('TX');
  });

  it('Clear all empties the resume, and Fill sample brings the sample back', async () => {
    await click('Fill sample');
    await click('Clear all');

    expect(root.querySelector<HTMLInputElement>('#rb-first')?.value).toBe('');
    // Empty again, so the faded example comes back.
    expect(root.querySelector('.builder__preview-doc--example')).not.toBeNull();
    expect(root.querySelector('.builder__missing')?.textContent).toContain(
      'First name, Last name, Email, Phone, Country, City',
    );

    await type('#rb-years', '3');
    expect(preview().querySelector('h2')?.textContent).toContain('Your Name');
    expect(previewText()).toContain('Add your education on the left');
    expect(previewText()).toContain('Add skills on the left');
    expect(preview().querySelector('.preview__qr')).toBeNull();

    await click('Fill sample');

    expect(preview().querySelector('h2')?.textContent).toContain('Daniel Rivera');
    expect(root.querySelector('.builder__missing')).toBeNull();
  });

  it('updates the preview as you type and lists only the fields still missing', async () => {
    await click('Clear all');
    await type('#rb-first', 'Ana');
    await type('#rb-last', 'Silva');
    await type('#rb-email', 'ana@example.com');

    expect(preview().querySelector('h2')?.textContent).toContain('Ana Silva');
    expect(previewText()).toContain('ana@example.com');
    expect(root.querySelector('.builder__missing')?.textContent).toContain(
      '(Phone, Country, City)',
    );
  });

  it('keeps only digits in years of experience', async () => {
    await type('#rb-years', '1a2');

    expect(root.querySelector<HTMLInputElement>('#rb-years')?.value).toBe('12');
    expect(previewText()).toContain('12 years experience');
  });

  it('shows a QR code only when there is a video link', async () => {
    await click('Fill sample');
    await openSection('Digital Profile');
    await type('#rb-video-link', '');
    expect(preview().querySelector('.preview__qr')).toBeNull();

    await type('#rb-video-link', 'https://vimeo.com/123');
    expect(preview().querySelector('.preview__qr')).not.toBeNull();
  });

  it('adds skills from suggestions and from the custom box, without duplicates', async () => {
    await openSection('Skills');
    await click('Warehouse · 6');
    button('+ Forklift').click();
    await fixture.whenStable();

    expect(previewText()).toContain('Forklift');
    expect(button('✓ Forklift (added)').disabled).toBe(true);

    const custom = root.querySelector<HTMLInputElement>(
      'input[aria-label="Add your own skill"]',
    )!;
    await type('input[aria-label="Add your own skill"]', 'forklift');
    custom.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    await fixture.whenStable();
    expect(previewText().match(/Forklift/g)?.length).toBe(1);

    await type('input[aria-label="Add your own skill"]', 'Spanish');
    custom.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    await fixture.whenStable();
    expect(previewText()).toContain('Spanish');
    expect(custom.value).toBe('');
  });

  it('lists positions for the chosen job category and resets a position that does not fit', async () => {
    await click('Fill sample');
    await openSection('Job Preferences');
    const category = root.querySelector<HTMLSelectElement>('#rb-category')!;
    const position = () => root.querySelector<HTMLSelectElement>('#rb-ptype')!;
    const choose = async (select: HTMLSelectElement, value: string) => {
      select.value = value;
      select.dispatchEvent(new Event('change'));
      await fixture.whenStable();
    };

    expect(position().value).toBe('Shift Supervisor');
    expect([...position().options].map((o) => o.value)).toContain('Line Cook');

    await choose(category, 'Driving & Delivery');
    expect(position().value).toBe('');
    expect([...position().options].map((o) => o.value)).toEqual([
      '',
      'Delivery Driver (Van / Box Truck)',
      'CDL Truck Driver (Class A / Class B)',
      'Courier',
      'Route Driver',
      'Rideshare / Shuttle Driver',
      'Mover / Helper',
      '__other__',
    ]);

    await choose(position(), 'Courier');
    expect(previewText()).toContain('Courier');

    await choose(category, '');
    expect(position().disabled).toBe(true);
    expect(position().options[0].textContent?.trim()).toBe('Pick a job category first');
  });

  it('lets people type their own category and position with "Other"', async () => {
    await openSection('Job Preferences');
    const choose = async (selector: string, value: string) => {
      const select = root.querySelector<HTMLSelectElement>(selector)!;
      select.value = value;
      select.dispatchEvent(new Event('change'));
      await fixture.whenStable();
    };

    // Listed category, own position.
    await choose('#rb-category', 'Driving & Delivery');
    await choose('#rb-ptype', '__other__');
    await type('#rb-ptype-other', 'Tow Truck Driver');
    expect(previewText()).toContain('Tow Truck Driver');

    // Own category: the position becomes a plain text box.
    await choose('#rb-category', '__other__');
    expect(root.querySelector('#rb-ptype-other')).toBeNull();
    expect(root.querySelector('#rb-ptype')?.tagName).toBe('INPUT');
    await type('#rb-category-other', 'Event Staffing');
    await type('#rb-ptype', 'Usher');
    expect(previewText()).toContain('Event Staffing · Usher');

    // Fill sample goes back to the dropdowns.
    await click('Fill sample');
    expect(root.querySelector('#rb-category-other')).toBeNull();
    expect(root.querySelector('#rb-ptype')?.tagName).toBe('SELECT');
  });

  it('adds and removes work experience entries', async () => {
    await openSection('Work Experience');
    await click('+ Add work experience');
    expect(root.querySelectorAll('#rb-panel-work fieldset').length).toBe(2);

    const remove = root.querySelector<HTMLButtonElement>(
      '#rb-panel-work .builder__remove',
    )!;
    remove.click();
    await fixture.whenStable();
    expect(root.querySelectorAll('#rb-panel-work fieldset').length).toBe(1);
    expect(previewText()).not.toContain('Harbor Grill · Hoboken');
  });

  it('refuses a photo that is too large or not JPG/PNG', async () => {
    await openSection('Digital Profile');
    const big = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'big.png', {
      type: 'image/png',
    });
    await upload('input[accept="image/jpeg,image/png"]', big);
    expect(root.textContent).toContain('That photo is over 5 MB');

    const gif = new File(['x'], 'anim.gif', { type: 'image/gif' });
    await upload('input[accept="image/jpeg,image/png"]', gif);
    expect(root.textContent).toContain('Please choose a JPG or PNG photo.');
    expect(preview().querySelector('img')).toBeNull();
  });

  it('opens the photo editor after upload, then offers Change photo and Zoom & position', async () => {
    await openSection('Digital Profile');
    const fileLabel = () =>
      root
        .querySelector('input[accept="image/jpeg,image/png"]')!
        .closest('label')!
        .textContent?.trim();
    expect(fileLabel()).toBe('Upload photo');

    const png = new File([new Uint8Array([137, 80, 78, 71])], 'me.png', {
      type: 'image/png',
    });
    await upload('input[accept="image/jpeg,image/png"]', png);
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(root.querySelector('br-photo-editor [role="dialog"]')).not.toBeNull();
    });
    expect(fileLabel()).toBe('Change photo');

    await click('Cancel');
    expect(root.querySelector('br-photo-editor')).toBeNull();
    expect(preview().querySelector('img[alt="Profile photo"]')).not.toBeNull();

    await click('Zoom & position');
    expect(root.querySelector('br-photo-editor')).not.toBeNull();
    await click('Save photo');
    expect(root.querySelector('br-photo-editor')).toBeNull();

    await click('Remove photo');
    expect(fileLabel()).toBe('Upload photo');
  });

  it('shows how complete the resume is next to the live preview', async () => {
    await click('Fill sample');
    const progress = () => root.querySelector<HTMLElement>('[role="progressbar"]')!;
    expect(progress().getAttribute('aria-valuenow')).toBe('0');

    await click('Clear all');
    expect(progress().getAttribute('aria-valuenow')).toBe('0');
    expect(root.querySelector('.builder__preview-bar')?.textContent).toContain(
      '0% complete',
    );

    await type('#rb-first', 'Ana');
    await type('#rb-last', 'Silva');
    await type('#rb-email', 'ana@example.com');
    await type('#rb-phone', '555 0100');
    await type('#rb-city', 'Newark');
    expect(progress().getAttribute('aria-valuenow')).toBe('0');
    const country = root.querySelector<HTMLSelectElement>('#rb-country')!;
    country.value = 'US';
    country.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(progress().getAttribute('aria-valuenow')).toBe('0');
    const state = root.querySelector<HTMLSelectElement>('#rb-state')!;
    state.value = 'NJ';
    state.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(progress().getAttribute('aria-valuenow')).toBe('10');

    await openSection('Job Preferences');
    const choose = async (selector: string, value: string) => {
      const select = root.querySelector<HTMLSelectElement>(selector)!;
      select.value = value;
      select.dispatchEvent(new Event('change'));
      await fixture.whenStable();
    };
    await choose('#rb-category', 'Driving & Delivery');
    await choose('#rb-ptype', 'Courier');
    expect(progress().getAttribute('aria-valuenow')).toBe('10');
    await click('Full Time');
    // Job Preferences is worth 10%.
    expect(progress().getAttribute('aria-valuenow')).toBe('20');
    expect(
      root.querySelector('#rb-sec-prefs .builder__weight--done')?.textContent,
    ).toContain('10%');
  });

  it('puts the country calling code in front of the phone number', async () => {
    await click('Fill sample');
    expect(previewText()).toContain('+1 201-555-0148');

    const country = root.querySelector<HTMLSelectElement>('#rb-phone-country')!;
    expect(country.options[0].value).toBe('US');
    country.value = 'IN';
    country.dispatchEvent(new Event('change'));
    await fixture.whenStable();

    expect(root.querySelector('.builder__phone-face')?.textContent).toContain('+91');
    expect(previewText()).toContain('+91 201-555-0148');
  });

  it('formats the phone as 201-555-0148 while typing', async () => {
    const phone = root.querySelector<HTMLInputElement>('#rb-phone')!;
    await type('#rb-phone', '2015');
    expect(phone.value).toBe('201-5');
    await type('#rb-phone', '(973) 555 0199 ext');
    expect(phone.value).toBe('973-555-0199');
    expect(previewText()).toContain('+1 973-555-0199');
  });

  it('shows an uploaded photo in the preview', async () => {
    await openSection('Digital Profile');
    const png = new File([new Uint8Array([137, 80, 78, 71])], 'me.png', {
      type: 'image/png',
    });
    await upload('input[accept="image/jpeg,image/png"]', png);
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(preview().querySelector('img[alt="Profile photo"]')).not.toBeNull();
    });
  });

  it('plays an uploaded video in the preview and releases it on remove', async () => {
    const created = vi.fn(() => 'blob:video-1');
    const revoked = vi.fn();
    Object.assign(URL, { createObjectURL: created, revokeObjectURL: revoked });

    await openSection('Digital Profile');
    const video = new File(['v'], 'intro.mp4', { type: 'video/mp4' });
    await upload('input[accept^="video/"]', video);

    expect(preview().querySelector('video')?.getAttribute('src')).toBe('blob:video-1');
    expect(previewText()).toContain('Watch: 90-sec intro');

    await click('Remove video');
    expect(preview().querySelector('video')).toBeNull();
    expect(revoked).toHaveBeenCalledWith('blob:video-1');
  });

  it('opens the recorder from Record video and gives focus back when it closes', async () => {
    await click('Fill sample');
    Object.defineProperty(navigator, 'mediaDevices', {
      value: { getUserMedia: vi.fn(() => new Promise(() => undefined)) },
      configurable: true,
    });
    vi.stubGlobal('MediaRecorder', class {});
    await openSection('Digital Profile');
    const record = button('Record video');
    record.focus();
    record.click();
    await fixture.whenStable();

    expect(root.querySelector('[role="dialog"]')?.textContent).toContain(
      'Record your 90-second video',
    );
    expect(root.querySelector('.rec__prompter')?.textContent).toContain(
      'Hi, I’m Daniel Rivera',
    );

    root.querySelector<HTMLButtonElement>('.rec__head button')!.click();
    await fixture.whenStable();
    expect(root.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement).toBe(record);
    vi.unstubAllGlobals();
  });

  it('shows the sample pitch in the Digital Profile section', async () => {
    await click('Fill sample');
    await openSection('Digital Profile');
    expect(root.querySelector<HTMLTextAreaElement>('.pitch__text')?.value).toContain(
      'Hi, I’m Daniel Rivera',
    );
  });

  it('Preview Mode hides the form and Back to editor brings it back', async () => {
    await click('Preview Mode');
    expect(root.querySelector('.builder__form')).toBeNull();
    expect(button('Back to editor').getAttribute('aria-pressed')).toBe('true');

    await click('Back to editor');
    expect(root.querySelector('.builder__form')).not.toBeNull();
  });

  it('keeps sections open independently with aria-expanded', async () => {
    const toggles = root.querySelectorAll<HTMLButtonElement>('.builder__section-toggle');
    expect(toggles[1].getAttribute('aria-expanded')).toBe('true');
    expect(toggles[9].getAttribute('aria-expanded')).toBe('true');

    toggles[1].click();
    await fixture.whenStable();
    expect(toggles[1].getAttribute('aria-expanded')).toBe('false');
    expect(root.querySelector('#rb-first')).toBeNull();
    expect(toggles[9].getAttribute('aria-expanded')).toBe('true');
  });

  describe('saving', () => {
    const status = () =>
      root.querySelector('.builder__note[role="status"]')?.textContent?.trim() ?? '';
    const badge = () => root.querySelector('.builder__status')?.textContent?.trim() ?? '';
    const link = (label: string) =>
      [...root.querySelectorAll<HTMLAnchorElement>('a')].find(
        (a) => a.textContent?.trim() === label,
      );

    it('asks a signed-out visitor to log in, and keeps their typing for afterwards', async () => {
      expect(badge()).toBe('');
      const login = link('Log in to save')!;
      expect(login.getAttribute('href')).toBe(
        '/log-in?returnUrl=%2Fjob-seekers%2Fresume-builder',
      );
      expect(button('Save resume')).toBeUndefined();

      await type('#rb-first', 'Priya');
      login.dispatchEvent(new MouseEvent('click', { button: 0, cancelable: true }));
      expect(JSON.parse(sessionStorage.getItem('br-resume-draft')!).first).toBe('Priya');
      expect(savedResumes.load).not.toHaveBeenCalled();
    });

    it('brings the kept resume back after logging in', async () => {
      sessionStorage.setItem('br-resume-draft', JSON.stringify({ first: 'Priya' }));
      await setUp(true);

      expect(root.querySelector<HTMLInputElement>('#rb-first')?.value).toBe('Priya');
      expect(status()).toContain('Your resume is back');
      expect(sessionStorage.getItem('br-resume-draft')).toBeNull();
    });

    it('loads the saved resume when a logged-in person opens the page', async () => {
      await setUp(true, {
        resume: { first: 'Maria', category: 'My own category', positionType: 'Baker' },
        updatedAt: '2026-12-14T09:00:00.000Z',
        hasPhoto: false,
      });

      expect(savedResumes.load).toHaveBeenCalledTimes(1);
      expect(root.querySelector<HTMLInputElement>('#rb-first')?.value).toBe('Maria');
      expect(badge()).toMatch(/^Saved · /);
      await openSection('Job Preferences');
      expect(root.querySelector<HTMLInputElement>('#rb-category-other')?.value).toBe(
        'My own category',
      );
    });

    it('starts from the resume an employer uploaded when nothing is saved yet', async () => {
      await setUp(true, null, null, {
        company: 'Acme Logistics',
        uploadedAt: '2026-12-20T10:00:00.000Z',
        text: 'Maria Lopez\nmaria@example.com',
        parsed: { firstName: 'Maria', lastName: 'Lopez', email: 'maria@example.com' },
      } as EmployerSharedResume);

      expect(savedResumes.loadFromEmployer).toHaveBeenCalledTimes(1);
      expect(root.querySelector<HTMLInputElement>('#rb-first')?.value).toBe('Maria');
      expect(status()).toContain('Acme Logistics shared your resume with us');
      expect(savedResumes.save).not.toHaveBeenCalled();
    });

    it('never replaces a saved resume with the employer’s upload', async () => {
      await setUp(true, {
        resume: { first: 'Maria' },
        updatedAt: '2026-12-14T09:00:00.000Z',
        hasPhoto: false,
      });
      expect(savedResumes.loadFromEmployer).not.toHaveBeenCalled();
    });

    it('saves, then notices new changes', async () => {
      await setUp(true);
      expect(badge()).toBe('Not saved');

      await click('Fill sample');
      await click('Save resume');
      await fixture.whenStable();
      expect(savedResumes.save).toHaveBeenCalledWith(
        expect.objectContaining({ first: 'Daniel' }),
      );
      expect(badge()).toMatch(/^Saved · /);
      expect(root.querySelector('.builder__status')?.getAttribute('data-state')).toBe(
        'saved',
      );

      await type('#rb-first', 'Dan');
      expect(badge()).toBe('Unsaved changes');
    });

    it('says so when saving fails', async () => {
      await setUp(true);
      savedResumes.save.mockRejectedValueOnce(new Error('offline'));

      await click('Save resume');
      await fixture.whenStable();
      expect(status()).toContain('Your resume could not be saved.');
      expect(root.querySelector('.builder__note--error')).not.toBeNull();
    });

    it('deletes the saved resume after asking first', async () => {
      await setUp(true, {
        resume: { first: 'Maria' },
        updatedAt: '2026-12-14T09:00:00.000Z',
        hasPhoto: false,
      });
      const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false);

      await click('Delete saved resume');
      expect(confirm).toHaveBeenCalled();
      expect(savedResumes.remove).not.toHaveBeenCalled();

      confirm.mockReturnValueOnce(true);
      await click('Delete saved resume');
      await fixture.whenStable();
      expect(savedResumes.remove).toHaveBeenCalledTimes(1);
      expect(status()).toContain('Your saved resume was deleted.');
      expect(button('Delete saved resume')).toBeUndefined();
    });

    const savedWithPhoto: SavedResume = {
      resume: { first: 'Maria' },
      updatedAt: '2026-12-14T09:00:00.000Z',
      hasPhoto: true,
    };
    const photoImg = () =>
      preview().querySelector<HTMLImageElement>('img[alt="Profile photo"]');

    it('loads the saved photo and does not upload it again', async () => {
      await setUp(true, savedWithPhoto, SAVED_JPEG);
      await vi.waitFor(() => {
        fixture.detectChanges();
        expect(photoImg()?.src).toMatch(/^data:image\/jpeg;base64,/);
      });
      expect(badge()).toMatch(/^Saved · /);

      await click('Save resume');
      await fixture.whenStable();
      expect(savedResumes.savePhoto).not.toHaveBeenCalled();
      expect(savedResumes.removePhoto).not.toHaveBeenCalled();
    });

    it('uploads a new photo after the written details', async () => {
      await setUp(true);
      await openSection('Digital Profile');
      const png = new File([new Uint8Array([137, 80, 78, 71])], 'me.png', {
        type: 'image/png',
      });
      await upload('input[accept="image/jpeg,image/png"]', png);
      await vi.waitFor(() => {
        fixture.detectChanges();
        expect(photoImg()).not.toBeNull();
      });
      await click('Cancel');

      await click('Save resume');
      await vi.waitFor(() => expect(savedResumes.savePhoto).toHaveBeenCalledTimes(1));
      const sent = savedResumes.savePhoto.mock.calls[0]![0];
      expect(sent.type).toBe('image/png');
      expect(sent.size).toBe(4);
      expect(savedResumes.save.mock.invocationCallOrder[0]).toBeLessThan(
        savedResumes.savePhoto.mock.invocationCallOrder[0]!,
      );
    });

    it('deletes the saved photo when it was removed before saving', async () => {
      await setUp(true, savedWithPhoto, SAVED_JPEG);
      await vi.waitFor(() => {
        fixture.detectChanges();
        expect(photoImg()).not.toBeNull();
      });
      await openSection('Digital Profile');
      await click('Remove photo');
      expect(badge()).toBe('Unsaved changes');

      await click('Save resume');
      await vi.waitFor(() => expect(savedResumes.removePhoto).toHaveBeenCalledTimes(1));
    });

    it('tells everyone employers can see saved resumes, with details on request', async () => {
      const more = button('Learn more')!;
      const details = root.querySelector<HTMLElement>('#rb-shared-details')!;
      expect(root.querySelector('.builder__shared')?.textContent).toContain(
        'Employers on BlueRise can see your saved resume.',
      );
      expect(more.getAttribute('aria-expanded')).toBe('false');
      expect(details.hidden).toBe(true);

      await click('Learn more');
      expect(button('Show less')?.getAttribute('aria-expanded')).toBe('true');
      expect(details.hidden).toBe(false);
      expect(details.textContent).toContain('Delete your saved resume');
    });

    it('says so when the photo cannot be saved', async () => {
      await setUp(true, savedWithPhoto, SAVED_JPEG);
      await vi.waitFor(() => {
        fixture.detectChanges();
        expect(photoImg()).not.toBeNull();
      });
      savedResumes.removePhoto.mockRejectedValueOnce(new Error('offline'));
      await openSection('Digital Profile');
      await click('Remove photo');

      await click('Save resume');
      await vi.waitFor(() => {
        fixture.detectChanges();
        expect(status()).toContain('Your resume was saved, but the photo could not be.');
      });
    });
  });
});

describe('makeQrCode', () => {
  it('returns a path and a size that includes the quiet zone', () => {
    const qr = makeQrCode('https://www.youtube.com/')!;
    // A short link fits in a version 2 code (25 modules), plus 4 blank modules on each side.
    expect(qr.size).toBe(25 + 8);
    expect(qr.path.startsWith('M4 4h1v1h-1z')).toBe(true);
  });

  it('returns null for empty text', () => {
    expect(makeQrCode('   ')).toBeNull();
  });
});
