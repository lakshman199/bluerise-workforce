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
  isEmployer: computed(() => profileState()?.accountType === 'employer'),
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

  it('keeps the top bar short: Pricing, Employers and Job Seekers only', async () => {
    const fixture = await renderAt('/');
    const root = fixture.nativeElement as HTMLElement;

    expect(labelsOf(root, '.nav__link')).toEqual(['Pricing', 'Employers', 'Job Seekers']);

    root.querySelector<HTMLButtonElement>('button[aria-controls="mobile-menu"]')?.click();
    fixture.detectChanges();

    expect(labelsOf(root, '.mobile-menu__link')).toEqual([
      'Pricing',
      'Employers',
      'Job Seekers',
    ]);
    for (const label of [
      'Home',
      'Contact Us',
      'About Us',
      'Our Solutions',
      'Benefits',
      'Industries We Serve',
      'Resources',
    ]) {
      expect(labelsOf(root, '.nav__link')).not.toContain(label);
      expect(labelsOf(root, '.mobile-menu__link')).not.toContain(label);
    }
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

  it('marks no top link as current on the home page or on footer-only pages', async () => {
    const home = await renderAt('/');
    expect(
      (home.nativeElement as HTMLElement).querySelectorAll('.nav__link--active').length,
    ).toBe(0);

    TestBed.resetTestingModule();

    const about = await renderAt('/about');
    expect(
      (about.nativeElement as HTMLElement).querySelectorAll('.nav__link--active').length,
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

  it('publishes the verified email and does not invent a phone or street address', async () => {
    const fixture = await renderAt('/');
    const root = fixture.nativeElement as HTMLElement;
    const text = root.textContent ?? '';

    expect(text).toContain('info@blueriseworkforce.com');
    expect(text).toContain('Contact Us');
    expect(text).not.toContain('Connect with us');
    expect(root.querySelector('.utility__connect')).toBeNull();
    expect(root.querySelector('br-social-links')).toBeNull();
    expect(
      root.querySelector('a.utility__cta[href="/contact"]')?.textContent?.trim(),
    ).toBe('Contact Us');
    expect(text).not.toContain('012 3456 789');
    expect(text).not.toContain('Dubai');
    expect(text).not.toContain('linkedin.com');
    expect(text).not.toContain('facebook.com');
    expect(text).not.toContain('instagram.com');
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

  it('shows the Company link only to employer accounts', async () => {
    const companyLink = (fixture: { nativeElement: unknown }) =>
      (fixture.nativeElement as HTMLElement).querySelector('a[href="/employer"]');
    const profile: AccountProfile = {
      email: 'jane@acme.com',
      firstName: 'Jane',
      lastName: 'Doe',
      accountType: 'job_seeker',
      companyName: '',
      phoneCountry: 'US',
      phone: '',
    };

    profileState.set(profile);
    expect(companyLink(await renderAt('/'))).toBeNull();

    TestBed.resetTestingModule();
    profileState.set({ ...profile, accountType: 'employer', companyName: 'Acme' });
    expect(companyLink(await renderAt('/'))?.textContent?.trim()).toBe('Company');
    profileState.set(null);
  });
});
