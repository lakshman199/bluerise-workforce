import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { API_BASE_URL } from '../../../core/api/api.tokens';
import { ApplyPage } from './apply-page';

describe('ApplyPage', () => {
  let fixture: ComponentFixture<ApplyPage>;
  let root: HTMLElement;
  let http: HttpTestingController;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [ApplyPage],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: '/api/v1' },
      ],
    });
    fixture = TestBed.createComponent(ApplyPage);
    root = fixture.nativeElement as HTMLElement;
    http = TestBed.inject(HttpTestingController);
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  const type = (id: string, value: string) => {
    const input = root.querySelector<HTMLInputElement>(`#${id}`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };

  const category = async (label: string) => {
    const button = [...root.querySelectorAll<HTMLButtonElement>('.apply__category')].find(
      (b) => b.textContent?.trim().startsWith(label),
    )!;
    button.click();
    await fixture.whenStable();
    return button;
  };

  const job = async (categoryLabel: string, jobLabel: string) => {
    await category(categoryLabel);
    const span = [...root.querySelectorAll('.apply__job span')].find(
      (el) => el.textContent?.trim() === jobLabel,
    );
    (span?.previousElementSibling as HTMLInputElement).click();
    await fixture.whenStable();
  };

  const submit = async () => {
    root.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
    await fixture.whenStable();
  };

  async function fillRequired() {
    type('apply-firstName', 'Maria');
    type('apply-lastName', 'Lopez');
    type('apply-phone', '201-555-0147');
    type('apply-zip', '07306');
    await job('Food and restaurant', 'Dishwasher');
    const authorizedYes = [
      ...root.querySelectorAll<HTMLInputElement>('input[type="radio"]'),
    ].find(
      (i) => i.getAttribute('formcontrolname') === 'workAuthorized' && i.value === 'yes',
    )!;
    authorizedYes.click();
    root.querySelector<HTMLInputElement>('#apply-consent')!.click();
    await fixture.whenStable();
  }

  it('asks for every Cost Check answer, including a resume upload', () => {
    const text = root.textContent ?? '';
    for (const label of [
      'First name',
      'Phone',
      'ZIP code',
      'Are you working right now?',
      'Jobs you can do',
      'Years of experience',
      'Hourly pay you’re looking for',
      'Languages you speak',
      'Full-time or part-time?',
      'Earliest start date',
      'How far can you travel?',
      'Do you have a car?',
      'Are you authorized to work in the U.S.?',
      'Upload your resume',
    ]) {
      expect(text).toContain(label);
    }
    expect(root.querySelector('input[type="file"]')?.getAttribute('accept')).toBe(
      '.pdf,.doc,.docx',
    );
  });

  it('no longer asks about certificates, days, or shifts', () => {
    const text = root.textContent ?? '';
    for (const label of [
      'Certificates or licenses',
      'Other certificates',
      'Days you can work',
      'Shifts you can work',
    ]) {
      expect(text).not.toContain(label);
    }
    expect(text).toContain('When and where');
  });

  it('shows only the main job categories until one is opened', () => {
    const labels = [...root.querySelectorAll('.apply__category')].map((b) =>
      b.textContent?.trim(),
    );
    expect(labels).toEqual([
      'Food and restaurant',
      'Retail, delivery and warehouse',
      'Cleaning and outdoor',
      'Construction and trades',
      'Care and beauty',
      'Office and other',
    ]);
    expect(root.querySelector('.apply__category-jobs')).toBeNull();
  });

  it('swaps the job list when another category is chosen and remembers picks', async () => {
    await job('Food and restaurant', 'Line cook / chef');
    let jobs = [...root.querySelectorAll('.apply__job span')].map((el) =>
      el.textContent?.trim(),
    );
    expect(jobs).toContain('Prep cook');

    const retail = await category('Retail, delivery and warehouse');
    jobs = [...root.querySelectorAll('.apply__job span')].map((el) =>
      el.textContent?.trim(),
    );
    expect(jobs).toEqual(['Retail / stock', 'Delivery driver', 'Warehouse']);
    expect(retail.getAttribute('aria-expanded')).toBe('true');

    const food = [...root.querySelectorAll('.apply__category')].find((b) =>
      b.textContent?.includes('Food and restaurant'),
    )!;
    expect(food.querySelector('.apply__category-count')?.textContent?.trim()).toBe('1');
    expect(root.querySelector('.apply__picked')?.textContent).toContain(
      'Line cook / chef',
    );
  });

  it('removes a job when its Selected chip is clicked', async () => {
    await job('Food and restaurant', 'Barista');
    root.querySelector<HTMLButtonElement>('.apply__picked-chip')!.click();
    await fixture.whenStable();
    expect(root.querySelector('.apply__picked')).toBeNull();
  });

  it('does not open categories on hover on touch devices', async () => {
    const food = root.querySelector<HTMLButtonElement>('.apply__category')!;
    food.dispatchEvent(new MouseEvent('mouseenter'));
    await new Promise((r) => setTimeout(r, 200));
    await fixture.whenStable();
    expect(root.querySelector('.apply__category-jobs')).toBeNull();
    expect(root.textContent).toContain('Tap a category');
  });

  it('shows what is missing instead of sending an incomplete form', async () => {
    await submit();

    const text = root.textContent ?? '';
    expect(text).toContain('Choose at least one job you can do.');
    expect(text).toContain('Please answer this question.');
    expect(text).toContain('Please check the highlighted answers above.');
    http.expectNone('/api/v1/job-seekers');
  });

  it('asks what the other work is when Other is chosen', async () => {
    await job('Office and other', 'Other');
    expect(root.querySelector('#apply-roleOther')).not.toBeNull();
  });

  it('sends a complete application and thanks the person', async () => {
    await fillRequired();
    await submit();

    const request = http.expectOne('/api/v1/job-seekers');
    const sent = JSON.parse(
      (request.request.body as FormData).get('application') as string,
    );
    expect(sent).toEqual(
      expect.objectContaining({
        firstName: 'Maria',
        zip: '07306',
        roles: ['dish'],
        jobType: 'either',
        workStatus: 'looking',
        workAuthorized: true,
        consent: true,
      }),
    );
    expect(sent.email).toBeUndefined();
    expect(sent.days).toBeUndefined();
    expect(sent.shifts).toBeUndefined();
    expect(sent.certifications).toBeUndefined();

    request.flush({
      data: { id: 'x', receivedAt: '', stored: true, resumeStored: false },
    });
    await fixture.whenStable();
    expect(root.textContent).toContain('You’re in the BlueRise talent pool');
  });

  it('refuses a resume that is not a PDF or Word file', async () => {
    const input = root.querySelector<HTMLInputElement>('#apply-resume-file')!;
    const file = new File(['hello'], 'photo.png', { type: 'image/png' });
    Object.defineProperty(input, 'files', { value: [file] });
    input.dispatchEvent(new Event('change'));
    await fixture.whenStable();

    expect(root.textContent).toContain('Choose a PDF or Word document');
  });

  it('shows the server’s reason when sending fails', async () => {
    await fillRequired();
    await submit();

    http.expectOne('/api/v1/job-seekers').flush(
      {
        statusCode: 400,
        message: ['zip must be a 5-digit ZIP code'],
        requestId: 'req-1',
      },
      { status: 400, statusText: 'Bad Request' },
    );
    await fixture.whenStable();

    expect(root.textContent).toContain('Your application was not sent');
  });
});

describe('ApplyPage on a computer with a mouse', () => {
  const original = window.matchMedia;

  beforeEach(() => {
    window.matchMedia = ((query: string) => ({
      matches: query.includes('hover: hover'),
      media: query,
      onchange: null,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia;
    TestBed.configureTestingModule({
      imports: [ApplyPage],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: '/api/v1' },
      ],
    });
  });

  afterEach(() => {
    window.matchMedia = original;
  });

  it('opens a category when the pointer rests on it, and swaps on the next one', async () => {
    const fixture = TestBed.createComponent(ApplyPage);
    const root = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
    const [food, retail] = [
      ...root.querySelectorAll<HTMLButtonElement>('.apply__category'),
    ];

    expect(root.textContent).toContain('Point to a category');

    food.dispatchEvent(new MouseEvent('mouseenter'));
    await new Promise((r) => setTimeout(r, 200));
    await fixture.whenStable();
    expect(root.querySelector('.apply__category-jobs')?.textContent).toContain(
      'Dishwasher',
    );

    // Brushing past a category for less than the pause does not swap the list.
    retail.dispatchEvent(new MouseEvent('mouseenter'));
    retail.dispatchEvent(new MouseEvent('mouseleave'));
    await new Promise((r) => setTimeout(r, 200));
    await fixture.whenStable();
    expect(root.querySelector('.apply__category-jobs')?.textContent).toContain(
      'Dishwasher',
    );

    retail.dispatchEvent(new MouseEvent('mouseenter'));
    await new Promise((r) => setTimeout(r, 200));
    await fixture.whenStable();
    expect(root.querySelector('.apply__category-jobs')?.textContent).toContain(
      'Warehouse',
    );

    // Moving the pointer away keeps the list open, so jobs can be ticked.
    retail.dispatchEvent(new MouseEvent('mouseleave'));
    await new Promise((r) => setTimeout(r, 200));
    await fixture.whenStable();
    expect(root.querySelector('.apply__category-jobs')).not.toBeNull();
  });
});
