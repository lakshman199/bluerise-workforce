import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  type AdminResumeSummary,
  type AdminStateCounts,
  NO_STATE,
  OUTSIDE_US,
  usStateName,
} from '@bluerise/shared-types';

import { toApiError } from '../../core/api/api-error';
import { AdminResumeService } from '../../core/api/admin-resume.service';
import { JOB_CATEGORY_GROUPS } from '../job-seekers/resume-builder/resume-builder-data';
import { formatDate, safeVideoLink } from './admin-links';
import { UsStateMap } from './us-state-map';

const PAGE_SIZE = 25;
/** The id of the line above the list; picking a state scrolls there. */
const RESULTS_ANCHOR = 'admin-results';

/** "New Jersey", "Outside the US" or "No state given" for the filter line. */
function stateLabel(code: string): string {
  if (code === OUTSIDE_US) return 'Outside the US';
  if (code === NO_STATE) return 'No state given';
  return usStateName(code);
}

/**
 * Admin only: every saved resume, newest first, with search, a category filter and a US
 * map. The map's visibility and the picked state live in the address (?map=1&state=NJ), so
 * Back and shared links work.
 */
@Component({
  selector: 'br-admin-resumes-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, UsStateMap],
  templateUrl: './admin-resumes-page.html',
  styleUrl: './admin-pages.scss',
})
export class AdminResumesPage {
  private readonly adminResumes = inject(AdminResumeService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly categoryGroups = JOB_CATEGORY_GROUPS;
  protected readonly items = signal<AdminResumeSummary[]>([]);
  protected readonly total = signal(0);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  /** The search that produced the list, so "Load more" continues the same one. */
  private search = { q: '', category: '' };
  protected readonly searched = signal(false);
  protected readonly videoLink = safeVideoLink;
  protected readonly formatDate = formatDate;

  protected readonly showMap = signal(false);
  protected readonly state = signal('');
  protected readonly stateName = computed(() => stateLabel(this.state()));
  protected readonly counts = signal<AdminStateCounts | null>(null);
  protected readonly countsError = signal('');
  /** The job category the map's numbers are for ('' for all). */
  protected readonly countsCategory = signal('');
  protected readonly countByState = computed(() =>
    Object.fromEntries((this.counts()?.states ?? []).map((s) => [s.state, s.count])),
  );

  constructor() {
    this.route.queryParamMap
      .pipe(takeUntilDestroyed(inject(DestroyRef)))
      .subscribe((params) => {
        const showMap = params.get('map') === '1';
        const state = (params.get('state') ?? '').toUpperCase();
        const stateChanged = state !== this.state();
        this.showMap.set(showMap);
        this.state.set(state);
        if (showMap && !this.counts()) void this.loadCounts();
        if (stateChanged || !this.items().length) void this.load(false);
      });
  }

  protected toggleMap(): void {
    this.go({ map: this.showMap() ? null : '1' });
  }

  /** Picking the shown state again shows all states. Either way the page moves to the list. */
  protected pickState(code: string): void {
    this.go({ state: code === this.state() ? null : code }, RESULTS_ANCHOR);
  }

  protected clearState(): void {
    this.go({ state: null }, RESULTS_ANCHOR);
  }

  protected onSearch(event: Event): void {
    event.preventDefault();
    const form = new FormData(event.target as HTMLFormElement);
    this.search = {
      q: String(form.get('q') ?? '').trim(),
      category: String(form.get('category') ?? ''),
    };
    this.searched.set(!!(this.search.q || this.search.category));
    void this.load(false);
    // The map's numbers follow the chosen job category.
    if (this.showMap()) void this.loadCounts();
  }

  /** A new job category applies straight away, without pressing Search. */
  protected onCategory(event: Event): void {
    (event.target as HTMLSelectElement).form?.requestSubmit();
  }

  protected loadMore(): void {
    void this.load(true);
  }

  /**
   * Changes the address (so Back works). With an anchor, the router scrolls to it after the
   * change; without one it goes to the top, as for any new page.
   */
  private go(queryParams: Record<string, string | null>, fragment?: string): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      queryParamsHandling: 'merge',
      fragment,
    });
  }

  private async loadCounts(): Promise<void> {
    this.countsError.set('');
    try {
      this.counts.set(await this.adminResumes.stateCounts(this.search.category));
      this.countsCategory.set(this.search.category);
    } catch (error) {
      this.countsError.set(`The map could not be loaded. ${toApiError(error).message}`);
    }
  }

  private async load(more: boolean): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      const page = await this.adminResumes.list({
        ...this.search,
        state: this.state() || undefined,
        limit: PAGE_SIZE,
        offset: more ? this.items().length : 0,
      });
      this.items.update((current) => (more ? [...current, ...page.items] : page.items));
      this.total.set(page.total);
    } catch (error) {
      this.error.set(`The resumes could not be loaded. ${toApiError(error).message}`);
    } finally {
      this.loading.set(false);
    }
  }
}
