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
  type AdminCityCounts,
  type AdminCountryCounts,
  type AdminResumeSummary,
  type AdminStateCounts,
  NO_COUNTRY,
  NO_STATE,
  US_COUNTRY,
  countryName,
  usStateName,
} from '@bluerise/shared-types';

import { toApiError } from '../../core/api/api-error';
import { AdminResumeService } from '../../core/api/admin-resume.service';
import { JOB_CATEGORY_GROUPS } from '../job-seekers/resume-builder/resume-builder-data';
import { AreaNav } from '../talent-pool/area-nav';
import { formatDate, safeVideoLink } from './admin-links';
import { CountryMap } from './country-map';
import { UsStateMap } from './us-state-map';
import { browserCountry } from './time-zone-country';
import { WorldGlobe } from './world-globe';

const PAGE_SIZE = 25;
/** The id of the line above the list; picking a state or city scrolls there. */
const RESULTS_ANCHOR = 'admin-results';
/** The id of the line above the map; picking a country scrolls there. */
const MAP_ANCHOR = 'admin-map-top';

/** "Pune, India", "New Jersey, United States", "United States, no state given"… */
function placeLabel(country: string, state: string, city: string): string {
  if (country === NO_COUNTRY) return 'No country given';
  const name = countryName(country) || country;
  if (state === NO_STATE) return `${name}, no state given`;
  const first = city || (state ? usStateName(state) : '');
  return [first, name].filter(Boolean).join(', ');
}

/**
 * Admin only: every saved resume, newest first, with search, a category filter and a world
 * map. The map shows first; hiding it is remembered in the address (?map=0). Everything
 * about the map lives in the address (?country=US&state=NJ, or ?country=IN&city=Pune), so
 * Back and shared links work.
 */
@Component({
  selector: 'br-admin-resumes-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, AreaNav, CountryMap, UsStateMap, WorldGlobe],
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

  protected readonly us = US_COUNTRY;
  protected readonly noCountry = NO_COUNTRY;
  protected readonly showMap = signal(true);
  /** The admin's own country, from their computer's time zone: the globe starts there. */
  protected readonly homeCountry = browserCountry();
  protected readonly country = signal('');
  protected readonly state = signal('');
  protected readonly city = signal('');
  protected readonly place = computed(() =>
    this.country() ? placeLabel(this.country(), this.state(), this.city()) : '',
  );
  protected readonly countryLabel = computed(() =>
    this.country() === NO_COUNTRY ? 'No country given' : countryName(this.country()),
  );

  protected readonly countryCounts = signal<AdminCountryCounts | null>(null);
  protected readonly stateCounts = signal<AdminStateCounts | null>(null);
  protected readonly cityCounts = signal<AdminCityCounts | null>(null);
  protected readonly countsError = signal('');
  /** The job category the map's numbers are for ('' for all). */
  protected readonly countsCategory = signal('');
  protected readonly countByCountry = computed(() =>
    Object.fromEntries(
      (this.countryCounts()?.countries ?? []).map((c) => [c.country, c.count]),
    ),
  );
  protected readonly countByState = computed(() =>
    Object.fromEntries((this.stateCounts()?.states ?? []).map((s) => [s.state, s.count])),
  );
  /** Resumes in the picked country, from the globe's numbers. */
  protected readonly countryTotal = computed(() => {
    const c = this.countryCounts();
    if (!c) return 0;
    return this.country() === NO_COUNTRY
      ? c.noCountry
      : (this.countByCountry()[this.country()] ?? 0);
  });

  constructor() {
    this.route.queryParamMap
      .pipe(takeUntilDestroyed(inject(DestroyRef)))
      .subscribe((params) => {
        // The map is open unless it was hidden (?map=0). Old links with ?map=1 still work.
        const showMap = params.get('map') !== '0';
        const country = (params.get('country') ?? '').toUpperCase();
        const state =
          country === US_COUNTRY ? (params.get('state') ?? '').toUpperCase() : '';
        const city =
          country && country !== US_COUNTRY ? (params.get('city') ?? '').trim() : '';
        const countryChanged = country !== this.country();
        const placeChanged =
          countryChanged || state !== this.state() || city !== this.city();
        this.showMap.set(showMap);
        this.country.set(country);
        this.state.set(state);
        this.city.set(city);
        if (countryChanged) {
          this.stateCounts.set(null);
          this.cityCounts.set(null);
        }
        if (showMap) void this.loadCounts(false);
        if (placeChanged || !this.items().length) void this.load(false);
      });
  }

  protected toggleMap(): void {
    this.go({ map: this.showMap() ? '0' : null });
  }

  /** Picking the shown country again goes back to the whole world. */
  protected pickCountry(code: string): void {
    const country = code === this.country() ? null : code;
    this.go({ country, state: null, city: null }, MAP_ANCHOR);
  }

  protected backToWorld(): void {
    this.go({ country: null, state: null, city: null }, MAP_ANCHOR);
  }

  /** Picking the shown state again shows the whole country. Either way the page moves to the list. */
  protected pickState(code: string): void {
    this.go({ state: code === this.state() ? null : code }, RESULTS_ANCHOR);
  }

  protected pickCity(city: string): void {
    const same = city.toLowerCase() === this.city().toLowerCase();
    this.go({ city: same ? null : city }, RESULTS_ANCHOR);
  }

  /** Removes the place filter; the map stays where it is. */
  protected clearPlace(): void {
    this.go({ country: null, state: null, city: null }, RESULTS_ANCHOR);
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
    if (this.showMap()) void this.loadCounts(true);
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

  /**
   * Loads the numbers the map needs: per country for the globe, and per state (US) or per
   * city (other countries) for the picked country. With `fresh`, reloads them all (the job
   * category changed); otherwise only what is missing.
   */
  private async loadCounts(fresh: boolean): Promise<void> {
    const category = this.search.category;
    const country = this.country();
    this.countsError.set('');
    try {
      const [world, states, cities] = await Promise.all([
        fresh || !this.countryCounts()
          ? this.adminResumes.countryCounts(category)
          : Promise.resolve(this.countryCounts()!),
        country === US_COUNTRY && (fresh || !this.stateCounts())
          ? this.adminResumes.stateCounts(category)
          : Promise.resolve(this.stateCounts()),
        country &&
        country !== US_COUNTRY &&
        country !== NO_COUNTRY &&
        (fresh || !this.cityCounts())
          ? this.adminResumes.cityCounts(country, category)
          : Promise.resolve(this.cityCounts()),
      ]);
      // A newer pick or search has started; its own load will fill these in.
      if (country !== this.country() || category !== this.search.category) return;
      this.countryCounts.set(world);
      this.stateCounts.set(states);
      this.cityCounts.set(cities);
      this.countsCategory.set(category);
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
        country: this.country() || undefined,
        state: this.state() || undefined,
        city: this.city() || undefined,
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
