import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  type OnInit,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { NO_COUNTRY, countryName } from '@bluerise/shared-types';
import {
  type GeoPermissibleObjects,
  geoArea,
  geoCentroid,
  geoDistance,
  geoGraticule10,
  geoOrthographic,
  geoPath,
} from 'd3-geo';
import type { MultiPolygon } from 'geojson';

import { shade } from './map-shade';
import { WORLD_SHAPES } from './world-shapes';

/** The drawing is SIZE × SIZE units; CSS sets how big it shows. */
const SIZE = 500;
const RADIUS = 240;
/** Degrees the globe turns per arrow key press. */
const KEY_STEP = 15;
/** Degrees per animation frame while the globe turns by itself. */
const SPIN_STEP = 0.12;
/** A pointer that moves less than this many pixels clicked instead of dragging. */
const CLICK_SLOP = 5;

interface Country {
  code: string;
  geometry: MultiPolygon;
  /** Where its number goes: the middle of its biggest piece of land. */
  label: [number, number];
}

const COUNTRIES: readonly Country[] = WORLD_SHAPES.map((s) => {
  const geometry: MultiPolygon = { type: 'MultiPolygon', coordinates: s.p };
  const biggest = s.p.reduce((best, poly) =>
    geoArea({ type: 'Polygon', coordinates: poly }) >
    geoArea({ type: 'Polygon', coordinates: best })
      ? poly
      : best,
  );
  return {
    code: s.c,
    geometry,
    label: geoCentroid({ type: 'Polygon', coordinates: biggest }),
  };
});

const SPHERE: GeoPermissibleObjects = { type: 'Sphere' };
const GRATICULE = geoGraticule10();

/** Start over the Atlantic, with the Americas, Europe and Africa in view. */
const START: [number, number] = [50, -20];

function reducedMotion(): boolean {
  // Without matchMedia (tests, old browsers) the globe keeps still.
  return (
    typeof matchMedia !== 'function' ||
    matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * Admin only: a globe of saved resumes per country. Drag it (or use the arrow keys) to turn
 * it; click a country with resumes, or pick one from the list under it. It turns slowly by
 * itself until someone touches it, unless the person prefers reduced motion.
 */
@Component({
  selector: 'br-world-globe',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './world-globe.html',
  styleUrl: './world-globe.scss',
})
export class WorldGlobe implements OnInit {
  /** Resumes per country code, e.g. { US: 30, IN: 4 }. Missing countries have none. */
  readonly counts = input.required<Readonly<Record<string, number>>>();
  readonly noCountry = input(0);
  /** The country currently shown ('' for none). The globe turns to face it. */
  readonly selected = input('');
  /** Small, in the corner next to a country's map: no list, no numbers. */
  readonly compact = input(false);
  /**
   * A country to face when the globe first appears, such as the viewer's own (e.g. 'US').
   * The globe then stays still there instead of turning by itself. Unlike `selected`, it
   * picks nothing.
   */
  readonly home = input('');
  readonly pick = output<string>();

  protected readonly size = SIZE;
  protected readonly noCountryCode = NO_COUNTRY;
  /** [longitude, latitude] turn of the globe, as d3's rotate() takes it. */
  protected readonly rotation = signal<[number, number]>(START);

  private readonly projection = geoOrthographic()
    .scale(RADIUS)
    .translate([SIZE / 2, SIZE / 2])
    .clipAngle(90)
    .precision(0.5);
  private readonly path = geoPath(this.projection);

  private readonly max = computed(() => Math.max(0, ...Object.values(this.counts())));

  /** Everything that moves when the globe turns. */
  private readonly view = computed(() => {
    const [lon, lat] = this.rotation();
    this.projection.rotate([lon, lat]);
    const centre: [number, number] = [-lon, -lat];
    const counts = this.counts();
    const max = this.max();
    const countries = COUNTRIES.flatMap((c, i) => {
      const d = this.path(c.geometry);
      if (!d) return [];
      const count = counts[c.code] ?? 0;
      const name = c.code ? countryName(c.code) : '';
      return [{ i, code: c.code, d, count, name, shade: shade(count, max) }];
    });
    const badges = COUNTRIES.flatMap((c) => {
      const count = counts[c.code] ?? 0;
      // Only on the side facing us, a little in from the edge.
      if (!count || geoDistance(c.label, centre) > 1.45) return [];
      const [x, y] = this.projection(c.label) ?? [0, 0];
      return [{ code: c.code, x, y, count }];
    });
    return {
      sphere: this.path(SPHERE) ?? '',
      graticule: this.path(GRATICULE) ?? '',
      countries,
      badges,
    };
  });
  protected readonly sphere = computed(() => this.view().sphere);
  protected readonly graticule = computed(() => this.view().graticule);
  protected readonly countries = computed(() => this.view().countries);
  protected readonly badges = computed(() => this.view().badges);

  /** Countries with resumes, most first, for the list under the globe. */
  protected readonly ranked = computed(() => {
    const counts = this.counts();
    return Object.keys(counts)
      .filter((code) => counts[code]! > 0)
      .map((code) => ({ code, name: countryName(code) || code, count: counts[code]! }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  });

  protected readonly legend = computed(() => {
    const max = this.max();
    return [1, 2, 3, 4].map((level) => ({
      level,
      from: Math.floor(((level - 1) / 4) * max) + 1,
      to: Math.floor((level / 4) * max),
    }));
  });

  private spinning = false;
  private frame = 0;
  private drag: { x: number; y: number; start: [number, number]; moved: boolean } | null =
    null;
  /** Set when a drag ends, so the click that follows it does not pick a country. */
  private dragged = false;

  constructor() {
    afterNextRender(() => {
      if (!reducedMotion() && !this.selected() && !this.homeView()) this.startSpin();
    });
    // Picking a country (here or in the address) turns the globe to face it.
    effect(() => {
      const code = this.selected();
      untracked(() => {
        if (code) this.turnTo(code);
      });
    });
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  ngOnInit(): void {
    // Inputs are known here, before the first drawing, so the globe never jumps.
    const home = this.homeView();
    if (home && !this.selected()) this.rotation.set(home);
  }

  /** The turn that faces the home country, or null when there is none. */
  private homeView(): [number, number] | null {
    const home = this.home();
    // Some shapes (disputed areas) have no code, so '' must never match one.
    const country = home ? COUNTRIES.find((c) => c.code === home) : undefined;
    return country ? facing(country) : null;
  }

  protected label(name: string, count: number): string {
    return `${name}: ${count} ${count === 1 ? 'resume' : 'resumes'}`;
  }

  protected choose(code: string, count: number): void {
    if (this.dragged) return;
    if (code && count > 0) this.pick.emit(code);
  }

  protected onPointerDown(event: PointerEvent): void {
    if (event.button !== 0) return;
    this.stop();
    this.dragged = false;
    this.drag = {
      x: event.clientX,
      y: event.clientY,
      start: this.rotation(),
      moved: false,
    };
  }

  protected onPointerMove(event: PointerEvent): void {
    const drag = this.drag;
    if (!drag) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < CLICK_SLOP) return;
      drag.moved = true;
      // Only a real drag keeps the pointer, so a plain click still reaches the country.
      (event.currentTarget as Element).setPointerCapture?.(event.pointerId);
    }
    // About one globe-width of dragging turns it half way round.
    const width = (event.currentTarget as Element).getBoundingClientRect().width || SIZE;
    const k = 180 / width;
    this.rotation.set([drag.start[0] + dx * k, clampLat(drag.start[1] - dy * k)]);
  }

  protected onPointerUp(): void {
    this.dragged = !!this.drag?.moved;
    this.drag = null;
  }

  protected onKey(event: KeyboardEvent): void {
    const [lon, lat] = this.rotation();
    const turns: Record<string, [number, number]> = {
      ArrowLeft: [lon + KEY_STEP, lat],
      ArrowRight: [lon - KEY_STEP, lat],
      ArrowUp: [lon, clampLat(lat - KEY_STEP)],
      ArrowDown: [lon, clampLat(lat + KEY_STEP)],
    };
    const next = turns[event.key];
    if (!next) return;
    event.preventDefault();
    this.stop();
    this.rotation.set(next);
  }

  private startSpin(): void {
    if (typeof requestAnimationFrame !== 'function') return;
    this.spinning = true;
    const step = () => {
      if (!this.spinning) return;
      const [lon, lat] = this.rotation();
      this.rotation.set([lon + SPIN_STEP, lat]);
      this.frame = requestAnimationFrame(step);
    };
    this.frame = requestAnimationFrame(step);
  }

  /** Turns the globe so the country faces us: smoothly, or at once for reduced motion. */
  private turnTo(code: string): void {
    const country = COUNTRIES.find((c) => c.code === code);
    if (!country) return;
    this.stop();
    const from = this.rotation();
    const [lon, lat] = facing(country);
    // The shorter way round.
    const to: [number, number] = [from[0] + wrap(lon - from[0]), lat];
    if (reducedMotion() || typeof requestAnimationFrame !== 'function') {
      this.rotation.set(to);
      return;
    }
    const start = performance.now();
    const duration = 700;
    this.spinning = true;
    const step = (now: number) => {
      if (!this.spinning) return;
      const t = Math.min(1, (now - start) / duration);
      const e = 1 - (1 - t) ** 3;
      this.rotation.set([
        from[0] + (to[0] - from[0]) * e,
        from[1] + (to[1] - from[1]) * e,
      ]);
      if (t < 1) this.frame = requestAnimationFrame(step);
      else this.spinning = false;
    };
    this.frame = requestAnimationFrame(step);
  }

  private stop(): void {
    this.spinning = false;
    if (this.frame && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.frame);
    }
    this.frame = 0;
  }
}

/** The turn that puts a country in the middle of the globe. */
function facing(country: Country): [number, number] {
  return [-country.label[0], clampLat(-country.label[1])];
}

/** Keeps the poles from flipping over the top. */
function clampLat(lat: number): number {
  return Math.max(-80, Math.min(80, lat));
}

/** An angle in degrees as -180…180. */
function wrap(deg: number): number {
  return ((((deg + 180) % 360) + 360) % 360) - 180;
}
