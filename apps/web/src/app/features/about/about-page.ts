import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  ABOUT_HERO_IMAGE,
  ABOUT_STORY,
  ABOUT_SOLUTIONS,
  ABOUT_MODEL,
} from './about-content';
import { Reveal } from '../../shared/reveal';

@Component({
  selector: 'br-about-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Reveal, RouterLink],
  templateUrl: './about-page.html',
  styleUrl: './about-page.scss',
})
export class AboutPage {
  protected readonly heroImage = ABOUT_HERO_IMAGE;
  protected readonly story = ABOUT_STORY;
  protected readonly solutions = ABOUT_SOLUTIONS;
  protected readonly model = ABOUT_MODEL;
}
