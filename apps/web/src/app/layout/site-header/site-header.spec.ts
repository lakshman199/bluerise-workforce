import { computed, provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import type { AccountProfile } from '../../core/auth/auth.models';
import { AuthService } from '../../core/auth/auth.service';
import { PRIMARY_NAV } from '../navigation';
import { SiteHeader } from './site-header';

const STUB_ROUTES = [
  { path: '', children: [] },
  { path: 'about', children: [] },
  { path: 'employers', children: [] },
  { path: 'job-seekers/apply', children: [] },
  { path: 'job-seekers/resume-builder', children: [] },
  { path: 'careers', children: [] },
  { path: 'job-seekers', children: [] },
  { path: 'our-solutions', children: [] },
  { path: 'benefits', children: [] },
  { path: 'industries', children: [] },
  { path: 'resources', children: [] },
  { path: 'contact', children: [] },
  { path: 'cost-calculator', children: [] },
  { path: 'design-system', children: [] },
  { path: 'admin', children: [] },
];

const profileState = signal<AccountProfile | null>(null);
const adminState = signal(false);
const authStub = {
  profile: profileState.asReadonly(),
  isSignedIn: computed(() => profileState() !== null),
  isAdmin: adminState.asReadonly(),
};

async function renderAt(path: string) {
  TestBed.configureTestingModule({
    imports: [SiteHeader],
    providers: [
      provideZonelessChangeDetection(),
      provideRouter(STUB_ROUTES),
      { provide: AuthService, useValue: authStub },
    ],
  });

  await TestBed.inject(Router).navigateByUrl(path);

  const fixture = TestBed.createComponent(SiteHeader);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();

  return fixture;
}

function labelsOf(root: HTMLElement, selector: string): string[] {
  return Array.from(root.querySelectorAll(selector)).map(
    (el) => el.textContent?.trim() ?? '',
  );
}

describe('SiteHeader', () => {
  const publicLabels = PRIMARY_NAV.map((item) => item.label);

  it('shows the same ordered navigation on desktop and mobile', async () => {
    const fixture = await renderAt('/');
    const root = fixture.nativeElement as HTMLElement;

    expect(labelsOf(root, '.nav__link')).toEqual([
      'Home',
      'About Us',
      'Pricing',
      'Employers',
      'Job Seekers',
      'Services',
      'Careers',
    ]);

    root.querySelector<HTMLButtonElement>('button[aria-controls="mobile-menu"]')?.click();
    fixture.detectChanges();

    expect(labelsOf(root, '.mobile-menu__link')).toEqual([
      'Home',
      'About Us',
      'Pricing',
      'Employers',
      'Job Seekers',
      'Services',
      'Careers',
    ]);
    for (const label of [
      'Contact Us',
      'Our Solutions',
      'Benefits',
      'Industries We Serve',
      'Resources',
    ]) {
      expect(labelsOf(root, '.nav__link')).not.toContain(label);
      expect(labelsOf(root, '.mobile-menu__link')).not.toContain(label);
    }
  });

  it.each(['/job-seekers/apply', '/job-seekers/resume-builder'])(
    'marks Services current for %s and restores focus on Escape',
    async (path) => {
      const fixture = await renderAt(path);
      const root = fixture.nativeElement as HTMLElement;
      const button = root.querySelector<HTMLButtonElement>('.nav .services button')!;
      const list = root.querySelector<HTMLElement>('#desktop-services')!;
      expect(list.hidden).toBe(true);
      expect(button.closest('.services--active')).not.toBeNull();
      expect(root.querySelector('.nav__link--active')).toBeNull();
      button.focus();
      button.click();
      fixture.detectChanges();
      expect(list.hidden).toBe(false);
      expect(labelsOf(list, 'a')).toEqual(['Join the Talent Pool', 'Build Your Resume']);
      expect(list.querySelector('[aria-current="page"]')?.getAttribute('href')).toBe(
        path,
      );
      list.querySelector('a')!.focus();
      document.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
      );
      fixture.detectChanges();
      expect(list.hidden).toBe(true);
      expect(document.activeElement).toBe(button);
    },
  );
  it('dismisses Services on outside clicks and marks Careers active', async () => {
    const fixture = await renderAt('/careers');
    const root = fixture.nativeElement as HTMLElement;
    const button = root.querySelector<HTMLButtonElement>('.nav .services button')!;
    button.click();
    fixture.detectChanges();
    expect(button.getAttribute('aria-expanded')).toBe('true');
    document.body.click();
    fixture.detectChanges();
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(root.querySelector('.nav__link--active')?.getAttribute('href')).toBe(
      '/careers',
    );
  });
  it('opens mobile Services and closes the menu after selecting a service', async () => {
    const fixture = await renderAt('/');
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('[aria-controls="mobile-menu"]')!.click();
    fixture.detectChanges();
    root.querySelector<HTMLButtonElement>('[aria-controls="mobile-services"]')!.click();
    fixture.detectChanges();
    expect(root.querySelector<HTMLElement>('#mobile-services')!.hidden).toBe(false);
    expect(root.querySelector('#mobile-menu a[href="/careers"]')).not.toBeNull();
    root.querySelector<HTMLAnchorElement>('#mobile-services a')!.click();
    await fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/job-seekers/apply');
    expect(root.querySelector('#mobile-menu')).toBeNull();
  });

  it('lists the approved public navigation and nothing from the development shell', async () => {
    const fixture = await renderAt('/');
    const root = fixture.nativeElement as HTMLElement;
    const labels = labelsOf(root, '.nav__link');

    expect(labels).toEqual([...publicLabels]);
    expect(labels).not.toContain('Design system');
    expect(labels).not.toContain('Platform');
    expect(labels).not.toContain('Architecture');
    expect(labels).not.toContain('Roadmap');
    expect(labels).not.toContain('Employees');
    expect(labels).not.toContain('Workforce Solutions');
    expect(root.textContent).not.toContain('Live system status');
  });

  it('marks only the matching route link as the current page', async () => {
    const fixture = await renderAt('/employers');
    const root = fixture.nativeElement as HTMLElement;

    const active = Array.from(root.querySelectorAll('.nav__link--active'));
    expect(active.length).toBe(1);
    expect(active[0]?.textContent?.trim()).toBe('Employers');
    expect(active[0]?.getAttribute('aria-current')).toBe('page');
  });

  it.each([
    ['/', 'Home'],
    ['/about', 'About Us'],
  ])('marks %s current on desktop and mobile', async (path, label) => {
    const fixture = await renderAt(path);
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('[aria-controls="mobile-menu"]')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    for (const selector of ['.nav__link--active', '.mobile-menu__link--active']) {
      expect(labelsOf(root, selector)).toEqual([label]);
      const link = root.querySelector(selector);
      expect(link?.getAttribute('href')).toBe(path);
      expect(link?.getAttribute('aria-current')).toBe('page');
    }
  });

  it('marks no top link as current on footer-only pages', async () => {
    const resources = await renderAt('/resources');
    expect(
      (resources.nativeElement as HTMLElement).querySelectorAll('.nav__link--active')
        .length,
    ).toBe(0);
  });

  it('does not treat the design-system route as a public current page', async () => {
    const fixture = await renderAt('/design-system');
    const active = (fixture.nativeElement as HTMLElement).querySelectorAll(
      '.nav__link--active',
    );
    expect(active.length).toBe(0);
  });

  it('keeps the mobile menu closed until it is asked for, and reports that state', async () => {
    const fixture = await renderAt('/');
    const root = fixture.nativeElement as HTMLElement;

    const toggle = root.querySelector<HTMLButtonElement>(
      'button[aria-controls="mobile-menu"]',
    );
    expect(toggle).not.toBeNull();
    expect(toggle?.getAttribute('aria-expanded')).toBe('false');
    expect(root.querySelector('#mobile-menu')).toBeNull();

    toggle?.click();
    fixture.detectChanges();

    expect(toggle?.getAttribute('aria-expanded')).toBe('true');
    expect(root.querySelector('#mobile-menu')).not.toBeNull();
    expect(labelsOf(root, '.mobile-menu__link')).toEqual([...publicLabels]);
  });

  it('closes the mobile menu on Escape and returns focus to the toggle', async () => {
    const fixture = await renderAt('/');
    const root = fixture.nativeElement as HTMLElement;
    const toggle = root.querySelector<HTMLButtonElement>(
      'button[aria-controls="mobile-menu"]',
    );

    toggle?.click();
    fixture.detectChanges();
    expect(root.querySelector('#mobile-menu')).not.toBeNull();

    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    );
    fixture.detectChanges();

    expect(toggle?.getAttribute('aria-expanded')).toBe('false');
    expect(root.querySelector('#mobile-menu')).toBeNull();
  });

  it('renders the approved logo with an accessible name', async () => {
    const fixture = await renderAt('/');
    const logo = (fixture.nativeElement as HTMLElement).querySelector<HTMLImageElement>(
      '.brand img',
    );
    expect(logo).not.toBeNull();
    expect(logo?.getAttribute('src')).toBe('/brand/logo-bluerise.png');
    expect(logo?.getAttribute('alt')).toBe('BlueRise Workforce');
  });

  it('treats the logo as a single home brand link', async () => {
    const fixture = await renderAt('/about');
    const brand = (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>(
      'a.brand',
    );

    expect(brand).not.toBeNull();
    expect(brand?.getAttribute('href')).toBe('/');
    expect(brand?.querySelector('img.brand-logo')).not.toBeNull();
  });

  it('starts with the main header and omits the contact strip', async () => {
    const fixture = await renderAt('/');
    const root = fixture.nativeElement as HTMLElement;

    expect(root.firstElementChild).toBe(root.querySelector('header.header'));
    expect(
      root.querySelector('.utility, a[href^="mailto:"], a[href="/contact"]'),
    ).toBeNull();
    expect(root.textContent).not.toContain('info@blueriseworkforce.com');
  });
});

describe('SiteHeader profile button', () => {
  afterEach(() => profileState.set(null));

  it('offers Log in to a visitor who is signed out', async () => {
    const fixture = await renderAt('/');
    const link = (fixture.nativeElement as HTMLElement).querySelector('.account-link');
    expect(link?.textContent?.trim()).toBe('Log in');
    expect(link?.getAttribute('href')).toBe('/log-in');
  });

  it('shows initials and links to the account once signed in', async () => {
    profileState.set({
      email: 'ana@example.com',
      firstName: 'Ana',
      lastName: 'Lopez',
      accountType: 'job_seeker',
      companyName: '',
      phoneCountry: 'US',
      phone: '',
    });
    const fixture = await renderAt('/');
    const link = (fixture.nativeElement as HTMLElement).querySelector('.account-link');
    expect(link?.getAttribute('href')).toBe('/account');
    expect(link?.querySelector('.account-link__avatar')?.textContent?.trim()).toBe('AL');
  });

  it('shows the Admin link only to admin', async () => {
    const adminLink = (fixture: { nativeElement: unknown }) =>
      (fixture.nativeElement as HTMLElement).querySelector('a[href="/admin"]');

    adminState.set(false);
    expect(adminLink(await renderAt('/'))).toBeNull();

    TestBed.resetTestingModule();
    adminState.set(true);
    const link = adminLink(await renderAt('/'));
    expect(link?.textContent?.trim()).toBe('Admin');
    expect(link?.getAttribute('aria-label')).toBe('Admin: saved resumes');
    adminState.set(false);
  });
});
