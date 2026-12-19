import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import {
  ABOUT_HERO_IMAGE,
  ABOUT_STORY,
  ABOUT_SOLUTIONS,
  ABOUT_MODEL,
} from './about-content';
import { AboutPage } from './about-page';

describe('AboutPage', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AboutPage],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([
          { path: 'employers', children: [] },
          { path: 'job-seekers', children: [] },
        ]),
      ],
    });
  });

  function render() {
    const fixture = TestBed.createComponent(AboutPage);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('presents the story, the problems and the service model in order', () => {
    const root = render();
    expect(
      Array.from(root.querySelectorAll('h1,h2'), (h) => h.textContent.trim()),
    ).toEqual([
      'Our Story',
      'What We Solve',
      'How BlueRise Works',
      'Built for both sides of the workforce.',
    ]);
    expect(Array.from(root.querySelectorAll('p'), (p) => p.textContent.trim())).toEqual([
      ...ABOUT_STORY,
      ...ABOUT_SOLUTIONS,
      ...ABOUT_MODEL,
    ]);
    expect(root.querySelectorAll('img')).toHaveLength(1);
  });
  it('renders the team collaboration artwork without describing people as employees', () => {
    const root = render();
    const image = root.querySelector<HTMLImageElement>('img.about__hero-image');

    expect(image?.getAttribute('src')).toBe(ABOUT_HERO_IMAGE.src);
    expect(image?.getAttribute('alt')).toBe(ABOUT_HERO_IMAGE.alt);
    expect(image?.getAttribute('alt')?.toLowerCase()).not.toContain('employee');
    expect(image?.getAttribute('width')).toBe(String(ABOUT_HERO_IMAGE.width));
    expect(image?.getAttribute('height')).toBe(String(ABOUT_HERO_IMAGE.height));
  });

  it('does not invent history, people, offices, awards, or counts', () => {
    const text = render().textContent ?? '';

    expect(text).not.toMatch(/founded|founder|CEO|headquarters|offices/i);
    expect(text).not.toMatch(/award|certif|ISO |employees worldwide/i);
    expect(text).not.toContain('customers');
  });

  it('offers one link for each audience in the final section', () => {
    const root = render();
    expect(
      Array.from(root.querySelectorAll('a'), (a) => [
        a.textContent.trim(),
        a.getAttribute('href'),
      ]),
    ).toEqual([
      ["I'm a Job Seeker", '/job-seekers'],
      ["I'm an Employer", '/employers'],
    ]);
  });
});
