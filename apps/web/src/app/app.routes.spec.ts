import { TestBed } from '@angular/core/testing';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';

describe('public route SEO', () => {
  function seoFor(path: string) {
    const route = routes.find((entry) => entry.path === path);
    return route?.data?.['seo'] as
      { title?: string; description?: string; noIndex?: boolean } | undefined;
  }

  it('gives public marketing pages unique titles and descriptions', () => {
    const paths = [
      '',
      'about',
      'inclusion',
      'employers',
      'job-seekers',
      'careers',
      'our-solutions',
      'benefits',
      'industries',
      'resources',
      'contact',
      'cost-calculator',
      'job-seekers/apply',
      'job-seekers/resume-builder',
    ];
    const titles = paths.map((path) => seoFor(path)?.title);
    const descriptions = paths.map((path) => seoFor(path)?.description);

    expect(titles.every(Boolean)).toBe(true);
    expect(descriptions.every((value) => (value?.length ?? 0) > 40)).toBe(true);
    expect(new Set(titles).size).toBe(paths.length);
    expect(new Set(descriptions).size).toBe(paths.length);
  });

  it('keeps the design system and 404 out of the public index', () => {
    expect(seoFor('design-system')?.noIndex).toBe(true);
    expect(seoFor('**')?.noIndex).toBe(true);
  });
});

it('loads the Careers placeholder from the public route', async () => {
  const careers = routes.find((route) => route.path === 'careers')!;
  TestBed.configureTestingModule({
    providers: [
      provideRouter([{ path: careers.path, loadComponent: careers.loadComponent }]),
    ],
  });
  const harness = await RouterTestingHarness.create('/careers');
  expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe(
    'Careers at BlueRise',
  );
  expect(harness.routeNativeElement?.querySelector('p')?.textContent?.trim()).toBe(
    "We're building this page. Check back soon for career opportunities with BlueRise.",
  );
});
