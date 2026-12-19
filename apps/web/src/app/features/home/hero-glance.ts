import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

import {
  GLANCE_CARDS,
  GLANCE_INTRO,
  GLANCE_HEADLINE_ACCENT,
  GLANCE_HEADLINE_LEAD,
} from './home-content';
import { Reveal } from '../../shared/reveal';

@Component({
  selector: 'br-hero-glance',
  imports: [Reveal, RouterLink],
  templateUrl: './hero-glance.html',
  styleUrl: './hero-glance.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HeroGlance {
  protected readonly headlineLead = GLANCE_HEADLINE_LEAD;
  protected readonly headlineAccent = GLANCE_HEADLINE_ACCENT;
  protected readonly intro = GLANCE_INTRO;
  protected readonly cards = GLANCE_CARDS;
}
