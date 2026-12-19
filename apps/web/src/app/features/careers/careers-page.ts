import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Reveal } from '../../shared/reveal';

@Component({
  imports: [Reveal],
  selector: 'br-careers-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<article class="br-section br-container br-glow">
    <h1 brReveal>Careers at BlueRise</h1>
    <p brReveal class="br-lead">
      We're building this page. Check back soon for career opportunities with BlueRise.
    </p>
  </article>`,
  styles: `
    article {
      text-align: center;
      overflow-wrap: anywhere;
    }
    h1,
    p {
      margin-inline: auto;
      text-wrap: balance;
    }
  `,
})
export class CareersPage {}
