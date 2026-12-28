import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import type { TalentPoolSummary } from '@bluerise/shared-types';

import { toApiError } from '../../core/api/api-error';
import { type Audience, TalentPoolService } from '../../core/api/talent-pool.service';
import { formatDate } from '../admin/admin-links';
import { AreaNav } from './area-nav';
import { placeLabel, rolesLabel, workStatusLabel } from './talent-pool-labels';

const PAGE_SIZE = 25;

/**
 * Talent pool sign-ups, newest first. One page for admins (`/admin/talent-pool`) and
 * employers (`/employer/talent-pool`), chosen by the route's `audience`.
 */
@Component({
  selector: 'br-talent-pool-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, AreaNav],
  templateUrl: './talent-pool-page.html',
  styleUrl: '../admin/admin-pages.scss',
})
export class TalentPoolPage {
  private readonly talentPool = inject(TalentPoolService);
  protected readonly audience: Audience =
    inject(ActivatedRoute).snapshot.data['audience'] === 'admin' ? 'admin' : 'employer';
  protected readonly base = `/${this.audience}/talent-pool`;

  protected readonly items = signal<TalentPoolSummary[]>([]);
  protected readonly total = signal(0);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly searched = signal(false);
  protected readonly formatDate = formatDate;
  protected readonly rolesLabel = rolesLabel;
  protected readonly workStatusLabel = workStatusLabel;
  protected readonly placeLabel = placeLabel;
  private q = '';

  constructor() {
    void this.load(false);
  }

  protected onSearch(event: Event): void {
    event.preventDefault();
    this.q = String(new FormData(event.target as HTMLFormElement).get('q') ?? '').trim();
    this.searched.set(!!this.q);
    void this.load(false);
  }

  protected loadMore(): void {
    void this.load(true);
  }

  private async load(more: boolean): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      const page = await this.talentPool.list(this.audience, {
        q: this.q,
        limit: PAGE_SIZE,
        offset: more ? this.items().length : 0,
      });
      this.items.update((current) => (more ? [...current, ...page.items] : page.items));
      this.total.set(page.total);
    } catch (error) {
      this.error.set(`The talent pool could not be loaded. ${toApiError(error).message}`);
    } finally {
      this.loading.set(false);
    }
  }
}
