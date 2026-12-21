import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { API_BASE_URL } from '../../../core/api/api.tokens';
import { AddressSuggestions } from './address-suggestions';
import { candidatePhone } from './candidate-phone';
import { ApplyPage } from './apply-page';
import { ResumeTextExtractor } from './resume-text-extractor.service';

describe('ApplyPage', () => {
  let fixture: ComponentFixture<ApplyPage>;
  let root: HTMLElement;
  let resolvePdf: (text: string) => void;
  const extract = (file: File) =>
    file.name.endsWith('.pdf')
      ? new Promise<string>((resolve) => {
          resolvePdf = resolve;
        })
      : Promise.resolve(null);
  let http: HttpTestingController;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [ApplyPage],
      providers: [
        { provide: ResumeTextExtractor, useValue: { extract } },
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

  async function attach(file: File) {
    const input = root.querySelector<HTMLInputElement>('#apply-resume-file')!;
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    input.dispatchEvent(new Event('change'));
    await fixture.whenStable();
  }

  const type = (id: string, value: string) => {
    const input = root.querySelector<HTMLInputElement>(`#${id}`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };

  async function job(value: string) {
    const select = root.querySelector<HTMLSelectElement>('#apply-roles')!;
    select.value = value;
    select.dispatchEvent(new Event('change'));
    await fixture.whenStable();
  }
  const submit = async () => {
    root.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
    await fixture.whenStable();
  };

  async function fillRequired() {
    type('apply-firstName', 'Maria');
    type('apply-lastName', 'Lopez');
    type('apply-phone', '201-555-0147');
    type('apply-postalCode', '07306');
    type('apply-email', 'candidate@ucmo.edu');
    type('apply-addressLine1', '123 Main St');
    type('apply-city', 'Jersey City');
    type('apply-stateProvince', 'NJ');
    type('apply-country', 'United States');
    await job('dish');
    const authorizedYes = [
      ...root.querySelectorAll<HTMLInputElement>('input[type="radio"]'),
    ].find(
      (i) => i.getAttribute('formcontrolname') === 'workAuthorized' && i.value === 'yes',
    )!;
    authorizedYes.click();
    root.querySelector<HTMLInputElement>('#apply-consent')!.click();
    await fixture.whenStable();
  }

  it('requires identity, email, phone and address even when names contain spaces', async () => {
    type('apply-firstName', '  ');
    type('apply-lastName', '  ');
    await submit();
    for (const name of [
      'firstName',
      'lastName',
      'phone',
      'email',
      'city',
      'stateProvince',
      'addressLine1',
      'postalCode',
      'country',
    ])
      expect(root.querySelector('#apply-' + name + '-error')).not.toBeNull();
    type('apply-email', 'test@invalid');
    await fixture.whenStable();
    expect(root.querySelector('#apply-email-error')?.textContent).toContain(
      'valid email',
    );
  });
  it('accepts a manually entered Indian address, optional names and a normalized phone', async () => {
    await fillRequired();
    const region = root.querySelector<HTMLSelectElement>('#apply-phoneRegion')!;
    region.value = 'IN';
    region.dispatchEvent(new Event('change'));
    type('apply-phone', '98765 43210');
    type('apply-preferredName', ' Mia ');
    type('apply-middleName', ' Ram Kumar ');
    type('apply-city', 'New Delhi');
    type('apply-stateProvince', 'Delhi');
    type('apply-country', 'India');
    type('apply-postalCode', '110001');
    await submit();
    const req = http.expectOne('/api/v1/job-seekers');
    expect(JSON.parse(req.request.body.get('application'))).toMatchObject({
      preferredName: 'Mia',
      middleName: 'Ram Kumar',
      phone: '+919876543210',
      postalCode: '110001',
      country: 'India',
    });
    req.flush({ data: { stored: true } });
  });
  it('searches the full country list and selects independently of the phone region', async () => {
    const input = root.querySelector<HTMLInputElement>('#apply-country')!;
    const phone = root.querySelector<HTMLSelectElement>('#apply-phoneRegion')!;
    expect(input.value).toBe('');
    input.dispatchEvent(new Event('focus'));
    await fixture.whenStable();
    expect(
      root.querySelectorAll('#apply-country-list [role=option]').length,
    ).toBeGreaterThan(200);
    const key = async (key: string) => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }));
      await fixture.whenStable();
    };
    for (const [query, iso, name, flag, dial] of [
      ['india', 'IN', 'India', '🇮🇳', '+91'],
      ['united states', 'US', 'United States', '🇺🇸', '+1'],
      ['GB', 'GB', 'United Kingdom', '🇬🇧', '+44'],
      ['Canada', 'CA', 'Canada', '🇨🇦', '+1'],
    ]) {
      type('apply-country', query);
      await fixture.whenStable();
      const option = root.querySelector('#country-option-' + iso);
      expect(option?.textContent).toContain(flag);
      expect(option?.textContent).toContain(dial);
      expect(phone.querySelector('option[value="' + iso + '"]')?.textContent).toContain(
        flag,
      );
      await key('ArrowDown');
      expect(input.getAttribute('aria-activedescendant')).toBe('country-option-' + iso);
      await key('Enter');
      expect(input.value).toBe(name);
      expect(input.getAttribute('aria-expanded')).toBe('false');
      expect(phone.value).toBe('US');
    }
    type('apply-country', '+91');
    await fixture.whenStable();
    expect(root.querySelector('#country-option-IN')).not.toBeNull();
    await key('Escape');
    expect(input.getAttribute('aria-expanded')).toBe('false');
  });
  it('revalidates the national phone on region changes without changing the address', async () => {
    type('apply-country', 'Canada');
    type('apply-phone', '61234567');
    const phone = root.querySelector<HTMLInputElement>('#apply-phone')!;
    phone.dispatchEvent(new Event('blur'));
    await fixture.whenStable();
    expect(phone.getAttribute('aria-invalid')).toBe('true');
    const region = root.querySelector<HTMLSelectElement>('#apply-phoneRegion')!;
    region.value = 'SG';
    region.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(phone.getAttribute('aria-invalid')).toBe('false');
    expect(root.querySelector<HTMLInputElement>('#apply-country')!.value).toBe('Canada');
  });
  it('fills a selected address while preserving the unit and allowing edits', async () => {
    type('apply-addressLine2', 'Suite 6');
    const addresses = fixture.debugElement.injector.get(AddressSuggestions);
    const choice = {
      addressLine1: '123 Main St',
      city: 'Boston',
      stateProvince: 'MA',
      postalCode: '02108',
      country: 'United States',
    };
    addresses.items.set([choice]);
    await fixture.whenStable();
    root.querySelector<HTMLElement>('[role="option"]')!.click();
    await fixture.whenStable();
    for (const [name, value] of Object.entries({ ...choice, addressLine2: 'Suite 6' }))
      expect(root.querySelector<HTMLInputElement>('#apply-' + name)!.value).toBe(value);
    type('apply-city', 'Edited');
    expect(root.querySelector<HTMLInputElement>('#apply-city')!.value).toBe('Edited');
  });
  it('only switches the untouched default calling code for an explicit foreign phone', async () => {
    await attach(new File(['pdf'], 'contact.pdf'));
    resolvePdf('Sample Tester\n+91 98765 43210');
    await Promise.resolve();
    await fixture.whenStable();
    expect(root.querySelector<HTMLSelectElement>('#apply-phoneRegion')!.value).toBe('IN');
    expect(root.querySelector<HTMLInputElement>('#apply-phone')!.value).toBe(
      '9876543210',
    );
  });
  it('shows a single form with an optional upload and no application paths', () => {
    expect(root.querySelectorAll('form')).toHaveLength(1);
    expect(root.querySelectorAll('input[type="file"]')).toHaveLength(1);
    expect(root.querySelector('#apply-firstName')).not.toBeNull();
    expect(root.textContent).toContain(
      "We'll fill in what we can. You can review everything before submitting.",
    );
    expect(root.querySelector('.apply__method')).toBeNull();
    expect(root.querySelector('#apply-resume-file')?.getAttribute('accept')).toBe(
      '.pdf,.doc,.docx',
    );
    expect(
      root
        .querySelector('label[for="apply-resume-file"]')
        ?.classList.contains('br-sr-only'),
    ).toBe(true);
    expect(Array.from(root.querySelectorAll('h2'), (h) => h.textContent.trim())).toEqual([
      'About you',
      'Work preferences',
    ]);
    expect(root.querySelector('h2 span')).toBeNull();
    expect(root.querySelector('[formcontrolname="hasCar"]:checked')).toBeNull();
    expect(root.querySelector('#apply-earliestStart')?.getAttribute('type')).toBe('date');
    expect(root.querySelector('#apply-expectedHourlyPay')?.getAttribute('type')).toBe(
      'number',
    );
  });
  it.each(['yes', 'no'])(
    'submits optional work preferences with car answer %s',
    async (answer) => {
      await fillRequired();
      type('apply-languages', ' English, Spanish ');
      type('apply-expectedHourlyPay', '18.75');
      type('apply-earliestStart', '2028-01-02');
      root
        .querySelector<HTMLInputElement>(
          '[formcontrolname="hasCar"][value="' + answer + '"]',
        )!
        .click();
      await submit();
      const request = http.expectOne('/api/v1/job-seekers');
      expect(JSON.parse(request.request.body.get('application'))).toMatchObject({
        languages: 'English, Spanish',
        expectedHourlyPay: 18.75,
        earliestStart: '2028-01-02',
        hasCar: answer === 'yes',
      });
      request.flush({ data: { stored: true, resumeStored: false } });
      await fixture.whenStable();
    },
  );
  it('attaches one resume locally until explicit submission', async () => {
    expect(root.querySelectorAll('input[type="file"]')).toHaveLength(1);
    await attach(new File(['%PDF-'], 'candidate.pdf'));
    expect(root.textContent).toContain('candidate.pdf');
    expect(root.textContent).toContain('Reading your resume');
    resolvePdf('private text');
    await Promise.resolve();
    await fixture.whenStable();
    expect(root.textContent).toContain('We were able to read');
    expect(root.textContent).not.toContain('private text');
    expect(root.querySelector<HTMLInputElement>('#apply-firstName')!.value).toBe('');
    http.expectNone('/api/v1/job-seekers');
    await fillRequired();
    await submit();
    const request = http.expectOne('/api/v1/job-seekers');
    expect((request.request.body.get('resume') as File).name).toBe('candidate.pdf');
    request.flush({ data: { stored: true, resumeStored: true } });
    await fixture.whenStable();
    expect(root.querySelector('form, input[type="file"]')).toBeNull();
  });

  it('protects city and state edits before and during extraction', async () => {
    type('apply-city', 'Austin');
    await attach(new File(['pdf'], 'contact.pdf'));
    type('apply-stateProvince', 'Texas');
    resolvePdf('Alex Smith\nSoftware Engineer\nWarrensburg, Missouri\nalex@example.com');
    await Promise.resolve();
    await fixture.whenStable();
    const value = (field: string) =>
      root.querySelector<HTMLInputElement>('#apply-' + field)!.value;
    expect(value('city')).toBe('Austin');
    expect(value('stateProvince')).toBe('Texas');
    expect(value('email')).toBe('alex@example.com');
    http.expectNone('/api/v1/job-seekers');
  });

  it('fills only untouched contacts and keeps edits across replacement and removal', async () => {
    const input = (name: string) =>
      root.querySelector<HTMLInputElement>('#apply-' + name)!;
    type('apply-firstName', 'Manual');
    await attach(new File(['pdf'], 'first.pdf'));
    type('apply-phone', '3125550100');
    resolvePdf(
      'Maria Lopez\nmaria@example.com\n201-555-0147\nNewark, NJ 07102\nExperience\nCook 5 years',
    );
    await Promise.resolve();
    await fixture.whenStable();
    expect(root.textContent).toContain('We filled in some details');
    expect(input('firstName').value).toBe('Manual');
    expect(input('lastName').value).toBe('Lopez');
    expect(input('email').value).toBe('maria@example.com');
    expect(input('postalCode').value).toBe('07102');
    expect(input('phone').value).toBe('3125550100');
    expect(input('consent').checked).toBe(false);
    expect(root.querySelector('[formcontrolname="workAuthorized"]:checked')).toBeNull();
    expect(input('experienceYears').value).toBe('');
    type('apply-email', 'edited@example.com');
    type('apply-postalCode', '');
    await attach(new File(['pdf'], 'second.pdf'));
    resolvePdf('Alex Jones\nnew@example.com\nChicago, IL 60618');
    await Promise.resolve();
    await fixture.whenStable();
    root.querySelector<HTMLButtonElement>('.apply__file-chosen button')!.click();
    await fixture.whenStable();
    expect(input('email').value).toBe('edited@example.com');
    expect(input('postalCode').value).toBe('');
    expect(input('lastName').value).toBe('Lopez');
    http.expectNone('/api/v1/job-seekers');
  });

  it('ignores an older result and submits the replacement DOC only on request', async () => {
    await fillRequired();
    await attach(new File(['pdf'], 'first.pdf'));
    await attach(new File(['legacy'], 'second.doc'));
    resolvePdf('old@example.com');
    await Promise.resolve();
    await fixture.whenStable();
    expect(root.textContent).toContain("We couldn't read");
    http.expectNone('/api/v1/job-seekers');
    await submit();
    const request = http.expectOne('/api/v1/job-seekers');
    expect((request.request.body.get('resume') as File).name).toBe('second.doc');
    request.flush({ data: { stored: true, resumeStored: true } });
  });

  const workText = 'Experience\nBarista | Jan 2020 - Jan 2023\nLanguages: English';

  it('fills only work evidence and leaves all other choices unchanged', async () => {
    const form = fixture.componentInstance['form'];
    const initial = form.getRawValue();
    await attach(new File(['pdf'], 'work.pdf'));
    resolvePdf(workText);
    await Promise.resolve();
    await fixture.whenStable();
    expect(form.getRawValue()).toEqual({
      ...initial,
      roles: ['barista'],
      experienceYears: '3',
      languages: 'English',
    });
    http.expectNone('/api/v1/job-seekers');
  });

  it('protects manual work answers during extraction including cleared roles', async () => {
    await attach(new File(['pdf'], 'work.pdf'));
    await job('dish');
    type('apply-experienceYears', '5');
    type('apply-languages', 'French');
    resolvePdf(workText);
    await Promise.resolve();
    await fixture.whenStable();
    const form = fixture.componentInstance['form'];
    expect(form.getRawValue()).toMatchObject({
      roles: ['dish'],
      experienceYears: 5,
      languages: 'French',
    });
    root.querySelector<HTMLButtonElement>('.apply__picked-chip')!.click();
    await attach(new File(['pdf'], 'again.pdf'));
    resolvePdf(workText);
    await Promise.resolve();
    await fixture.whenStable();
    expect(form.controls.roles.value).toEqual([]);
  });

  it('ignores pending extraction after removal', async () => {
    await attach(new File(['pdf'], 'pending.pdf'));
    root.querySelector<HTMLButtonElement>('.apply__file-chosen button')!.click();
    resolvePdf(workText + '\nold@example.com');
    await Promise.resolve();
    await fixture.whenStable();
    expect(fixture.componentInstance['form'].controls.roles.value).toEqual([]);
    expect(root.querySelector('[role="status"]')?.textContent?.trim()).toBe('');
    expect(root.textContent).not.toContain('pending.pdf');
    expect(root.querySelector<HTMLInputElement>('#apply-email')!.value).toBe('');
  });
  it('keeps answers and clears file errors when switching to manual entry', async () => {
    await fillRequired();
    await attach(new File([], 'empty.docx'));
    expect(root.textContent).toContain('This file is empty.');
    root.querySelector<HTMLButtonElement>('.apply__form > .br-field button')!.click();
    await fixture.whenStable();
    await submit();
    const request = http.expectOne('/api/v1/job-seekers');
    expect(request.request.body.has('resume')).toBe(false);
    request.flush({ data: { stored: true, resumeStored: false } });
  });

  it('requires consent even when all other answers are valid', async () => {
    await fillRequired();
    root.querySelector<HTMLInputElement>('#apply-consent')!.click();
    await submit();
    expect(root.querySelector('#apply-consent-error')).not.toBeNull();
    http.expectNone('/api/v1/job-seekers');
  });

  it('adds multiple roles from one picker and allows removal', async () => {
    await job('dish');
    await job('office');
    expect(root.querySelectorAll('.apply__picked-chip')).toHaveLength(2);
    expect(root.querySelector<HTMLOptionElement>('option[value="dish"]')!.disabled).toBe(
      true,
    );
    root.querySelector<HTMLButtonElement>('.apply__picked-chip')!.click();
    await fixture.whenStable();
    expect(root.querySelectorAll('.apply__picked-chip')).toHaveLength(1);
    expect(root.querySelector('.apply__picked')?.textContent).toContain('Office / admin');
  });
  it('requires a description for Other until removed', async () => {
    await fillRequired();
    await job('other');
    await submit();
    expect(root.textContent).toContain('Tell us what other work you can do.');
    http.expectNone('/api/v1/job-seekers');
    root.querySelector<HTMLButtonElement>('[aria-label="Remove Other"]')!.click();
    await fixture.whenStable();
    expect(root.querySelector('#apply-roleOther')).toBeNull();
  });
  it('shows what is missing instead of sending an incomplete form', async () => {
    await submit();

    const text = root.textContent ?? '';
    expect(text).toContain('Choose at least one job you can do.');
    expect(text).toContain('Please answer this question.');
    expect(text).toContain('Please check the highlighted answers above.');
    http.expectNone('/api/v1/job-seekers');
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
        postalCode: '07306',
        phone: '+12015550147',
        email: 'candidate@ucmo.edu',
        addressLine1: '123 Main St',
        city: 'Jersey City',
        stateProvince: 'NJ',
        country: 'United States',
        roles: ['dish'],
        jobType: 'either',
        workStatus: 'looking',
        workAuthorized: true,
        consent: true,
      }),
    );
    expect(request.request.body.has('resume')).toBe(false);
    for (const key of [
      'preferredName',
      'middleName',
      'titlePrefix',
      'addressLine2',
      'expectedHourlyPay',
      'earliestStart',
      'hasCar',
      'languages',
    ])
      expect(sent[key]).toBeUndefined();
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
    await attach(new File(['hello'], 'photo.png', { type: 'image/png' }));

    expect(root.textContent).toContain('Choose a PDF or Word document');
  });

  it('shows the server’s reason when sending fails', async () => {
    await fillRequired();
    await submit();

    http.expectOne('/api/v1/job-seekers').flush(
      {
        statusCode: 400,
        message: ['postalCode must be a 5-digit ZIP code'],
        requestId: 'req-1',
      },
      { status: 400, statusText: 'Bad Request' },
    );
    await fixture.whenStable();

    expect(root.textContent).toContain('Your application was not sent');
  });
});

describe('candidate phone', () => {
  it('validates lengths by calling region', () => {
    expect(candidatePhone('6602385558', 'US')).toBe('+16602385558');
    expect(candidatePhone('9876543210', 'IN')).toBe('+919876543210');
    expect(candidatePhone('61234567', 'SG')).toBe('+6561234567');
    for (const n of ['', '123456789', '16602385558', '660238555X'])
      expect(candidatePhone(n, 'US')).toBeUndefined();
    expect(candidatePhone('123', 'IN')).toBeUndefined();
  });
});
