import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { Audience } from '../../core/api/talent-pool.service';

interface Tab {
  label: string;
  path: string;
}

const TABS: Record<Audience, Tab[]> = {
  admin: [
    { label: 'Saved resumes', path: '/admin/resumes' },
    { label: 'Uploaded by employers', path: '/admin/uploads' },
    { label: 'Talent pool', path: '/admin/talent-pool' },
  ],
  employer: [
    { label: 'Your people', path: '/employer' },
    { label: 'BlueRise resumes', path: '/employer/job-seekers' },
    { label: 'Talent pool', path: '/employer/talent-pool' },
  ],
};

/** The tabs at the top of the admin pages, or of the employer pages. */
@Component({
  selector: 'br-area-nav',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <nav class="admin__nav" [attr.aria-label]="label()">
      @for (tab of tabs(); track tab.path) {
        <a
          [routerLink]="tab.path"
          [attr.aria-current]="tab.path === current() ? 'page' : null"
        >
          {{ tab.label }}
        </a>
      }
    </nav>
  `,
  styleUrl: '../admin/admin-pages.scss',
})
export class AreaNav {
  readonly audience = input.required<Audience>();
  /** The path of the page being shown, e.g. '/admin/talent-pool'. */
  readonly current = input.required<string>();

  protected readonly tabs = computed(() => TABS[this.audience()]);
  protected readonly label = computed(() =>
    this.audience() === 'admin' ? 'Admin pages' : 'Employer pages',
  );
}
