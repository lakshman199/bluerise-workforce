import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';

import { Reveal } from '../../shared/reveal';
import { HeroGlance } from './hero-glance';
import {
  AUDIENCES,
  CLOSE_LEAD,
  HERO_EYEBROW,
  HERO_HEADLINE_ACCENT,
  HERO_HEADLINE_PRIMARY,
  HERO_LEAD,
  HERO_PRIMARY_CTA,
  HERO_PRIMARY_HREF,
  HERO_SECONDARY_CTA,
  HERO_SECONDARY_HREF,
  HERO_SCENE_ALT,
  HERO_SCENE_FRAMES,
  HERO_SERVICE_CARDS,
  HOW_IT_WORKS_STEPS,
  TRUST_LEAD,
} from './home-content';

@Component({
  selector: 'br-home',
  imports: [Reveal, RouterLink, HeroGlance],
  templateUrl: './home.html',
  styleUrl: './home.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Home {
  protected readonly eyebrow = HERO_EYEBROW;
  protected readonly headlinePrimary = HERO_HEADLINE_PRIMARY;
  protected readonly headlineAccent = HERO_HEADLINE_ACCENT;
  protected readonly lead = HERO_LEAD;
  protected readonly primaryCta = HERO_PRIMARY_CTA;
  protected readonly primaryHref = HERO_PRIMARY_HREF;
  protected readonly secondaryCta = HERO_SECONDARY_CTA;
  protected readonly secondaryHref = HERO_SECONDARY_HREF;
  protected readonly sceneAlt = HERO_SCENE_ALT;
  protected readonly sceneFrames = HERO_SCENE_FRAMES;
  protected readonly serviceCards = HERO_SERVICE_CARDS;
  protected readonly frameLoaded = signal<readonly boolean[]>([
    false,
    false,
    false,
    false,
  ]);
  protected readonly frameFailed = signal<readonly boolean[]>([
    false,
    false,
    false,
    false,
  ]);

  protected allFramesReady(): boolean {
    return this.frameLoaded().every(Boolean);
  }

  protected lastReadyIndex(): number {
    return this.frameLoaded().lastIndexOf(true);
  }

  protected onFrameLoad(index: number): void {
    this.frameLoaded.update((current) =>
      current.map((value, i) => (i === index ? true : value)),
    );
  }

  protected onFrameError(index: number, event: Event): void {
    this.frameFailed.update((current) =>
      current.map((value, i) => (i === index ? true : value)),
    );
    const image = event.target;
    if (image instanceof HTMLImageElement) {
      image.removeAttribute('src');
    }
  }

  protected readonly audiences = AUDIENCES;
  protected readonly howItWorksSteps = HOW_IT_WORKS_STEPS;
  protected readonly trustLead = TRUST_LEAD;
  protected readonly closeLead = CLOSE_LEAD;

  constructor() {
    afterNextRender(() => {
      const hash = window.location.hash;
      if (hash === '#glance' || hash === '#purpose' || hash === HERO_PRIMARY_HREF) {
        this.scrollIdIntoView(hash.slice(1), false);
      }
    });
  }

  /**
   * Angular's in-memory anchor scrolling does not honour CSS `scroll-margin`, so the
   * sticky header would cover the target heading. Native `scrollIntoView` does.
   */
  protected onHeroPrimaryCta(event: Event): void {
    event.preventDefault();
    this.scrollIdIntoView(this.primaryHref.slice(1), true);
  }

  private scrollIdIntoView(id: string, smooth: boolean): void {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.getElementById(id)?.scrollIntoView({
      behavior: reduceMotion || !smooth ? 'auto' : 'smooth',
      block: 'start',
    });
  }
}
