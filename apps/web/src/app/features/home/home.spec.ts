import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { Home } from './home';
import {
  AUDIENCES,
  GLANCE_INTRO,
  GLANCE_CARDS,
  GLANCE_HEADLINE_ACCENT,
  GLANCE_HEADLINE_LEAD,
  HERO_HEADLINE_ACCENT,
  HERO_HEADLINE_PRIMARY,
  HERO_LEAD,
  HERO_PRIMARY_CTA,
  HERO_SCENE_ALT,
  HERO_SCENE_FRAMES,
  HERO_SECONDARY_CTA,
  HERO_SERVICE_CARDS,
  HOW_IT_WORKS_STEPS,
  TRUST_LEAD,
  CLOSE_LEAD,
} from './home-content';

if (typeof window.matchMedia !== 'function') {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    }),
  });
}

function setup() {
  TestBed.configureTestingModule({
    imports: [Home],
    providers: [
      provideZonelessChangeDetection(),
      provideRouter([
        { path: 'benefits', children: [] },
        { path: 'job-seekers', children: [] },
        { path: 'job-seekers/apply', children: [] },
        { path: 'contact', children: [] },
        { path: 'our-solutions', children: [] },
        { path: 'employers', children: [] },
      ]),
    ],
  });

  const fixture = TestBed.createComponent(Home);
  fixture.detectChanges();
  return fixture;
}

describe('Home', () => {
  it('uses the workforce hero message', () => {
    const fixture = setup();
    const root = fixture.nativeElement as HTMLElement;
    const heading = root.querySelector('h1')?.textContent ?? '';

    expect(heading).toContain(HERO_HEADLINE_PRIMARY);
    expect(heading).toContain(HERO_HEADLINE_ACCENT);
    expect(root.textContent).toContain(HERO_LEAD);
    expect(root.textContent).not.toContain('work is more than employment');
    expect(root.querySelectorAll('.hero__support').length).toBe(1);
  });

  it('points the hero to the process and the contact page', () => {
    const root = setup().nativeElement as HTMLElement;
    expect(root.querySelector('.hero a[href="#how-it-works"]')?.textContent.trim()).toBe(
      HERO_PRIMARY_CTA,
    );
    expect(root.querySelector('#how-it-works')).not.toBeNull();
    expect(root.querySelector('.hero a[href="/contact"]')?.textContent.trim()).toBe(
      HERO_SECONDARY_CTA,
    );
  });

  it('gives each audience one clear next step', () => {
    const root = setup().nativeElement as HTMLElement;
    expect(root.querySelectorAll('#purpose a')).toHaveLength(2);
    for (const audience of AUDIENCES) {
      expect(root.querySelector('#purpose')?.textContent).toContain(audience.body);
      expect(
        root
          .querySelector('#purpose a[href="' + audience.href + '"]')
          ?.textContent.trim(),
      ).toBe(audience.cta);
    }
    expect(root.querySelector('#community,#inclusion,#together,#about')).toBeNull();
  });
  it('plays the four-frame hero scene as one accessible visual', () => {
    const fixture = setup();
    const root = fixture.nativeElement as HTMLElement;
    const frames = Array.from(
      root.querySelectorAll<HTMLImageElement>('.hero-scene__frame'),
    );
    const text = root.textContent ?? '';

    expect(root.querySelector('.hero-scene')).not.toBeNull();
    expect(frames.map((frame) => frame.getAttribute('src'))).toEqual([
      ...HERO_SCENE_FRAMES,
    ]);
    expect(frames.every((frame) => frame.getAttribute('alt') === '')).toBe(true);
    expect(root.querySelector('.hero__visual figcaption')?.textContent?.trim()).toBe(
      HERO_SCENE_ALT,
    );
    expect(root.querySelector('.hero-scene--live')).toBeNull();

    frames[0]?.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(frames[0]?.hasAttribute('src')).toBe(false);
    expect(frames[0]?.classList.contains('hero-scene__frame--failed')).toBe(true);
    const cards = Array.from(
      root.querySelectorAll('.hero-float-card .hero-float-card__label'),
      (node) => node.textContent?.trim(),
    );
    expect(cards).toEqual(HERO_SERVICE_CARDS.map((card) => card.label));
    expect(new Set(cards).size).toBe(5);
    expect(root.querySelectorAll('.hero-float-card').length).toBe(5);
    expect(text).not.toContain('Employee portal');
    expect(text).not.toContain('Pay statement');
    expect(text).not.toContain('Coverage on file');
    expect(text).not.toContain('Direct deposit');
    expect(text).not.toContain('Enrolled');
    expect(text).not.toContain('3 of 5');
    expect(text).not.toContain('Live system status');
    expect(text).not.toContain('Phase 4');
    expect(text).not.toContain('Roadmap');
    expect(text).not.toContain('bluerise-api');
    expect(text).not.toMatch(/Priya|Marcus|Gusto|ADP/);
  });

  it('renders glance value cards under the hero visual without duplicating overlay cards', () => {
    const fixture = setup();
    const root = fixture.nativeElement as HTMLElement;
    const glance = root.querySelector('.hero .hero-glance');
    const heading = root.querySelector('#glance-heading');
    const cards = Array.from(
      root.querySelectorAll<HTMLAnchorElement>('.hero-glance .glance-card'),
    );

    expect(glance?.textContent).toContain(GLANCE_INTRO);
    expect(root.querySelector('.hero')?.contains(glance)).toBe(true);
    expect(heading?.textContent).toContain(GLANCE_HEADLINE_LEAD);
    expect(heading?.textContent).toContain(GLANCE_HEADLINE_ACCENT);
    expect(cards.map((card) => card.getAttribute('href'))).toEqual(
      GLANCE_CARDS.map((card) => card.href),
    );
    for (const card of GLANCE_CARDS) {
      expect(glance?.textContent).toContain(card.title);
      expect(glance?.textContent).toContain(card.body);
    }
    expect(root.querySelectorAll('.hero-float-card').length).toBe(5);
    expect(root.querySelectorAll('.hero-glance .glance-card').length).toBe(3);
  });

  it('explains three steps and offers contact and talent pool actions', () => {
    const root = setup().nativeElement as HTMLElement;
    expect(root.querySelectorAll('h1')).toHaveLength(1);
    expect(
      Array.from(root.querySelectorAll('h2'), (h) =>
        h.textContent.trim().replace(/\s+/g, ' '),
      ),
    ).toEqual([
      'One Connected Workforce Experience',
      'Built for Businesses and People',
      'How BlueRise Works',
      'Better for Business. Better for People.',
      'Ready to Get Started?',
    ]);
    expect(
      Array.from(root.querySelectorAll('#how-it-works h3'), (h) => h.textContent.trim()),
    ).toEqual(['Connect', 'Match', 'Support']);
    for (const step of HOW_IT_WORKS_STEPS)
      expect(root.querySelector('#how-it-works')?.textContent).toContain(step.body);
    const close = root.querySelector('#connect')!;
    expect(close.textContent).toContain(TRUST_LEAD);
    expect(close.textContent).toContain(CLOSE_LEAD);
    expect(close.querySelector('a[href="/contact"]')?.textContent.trim()).toBe(
      'Talk to BlueRise',
    );
    expect(close.querySelector('a[href="/job-seekers/apply"]')?.textContent.trim()).toBe(
      'Join the Talent Pool',
    );
  });
});
