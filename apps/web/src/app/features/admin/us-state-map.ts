import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import { NO_STATE, OUTSIDE_US, usStateName } from '@bluerise/shared-types';

import { US_MAP_HEIGHT, US_STATE_SHAPES } from './us-state-shapes';

/** States too small to hold a number; they get a labelled box to the right of the map. */
const SMALL_STATES = ['VT', 'NH', 'MA', 'RI', 'CT', 'NJ', 'DE', 'MD', 'DC'];
const CALLOUT_X = 965;
const CALLOUT_TOP = 110;
const CALLOUT_STEP = 26;

/** Shade 0 (no resumes) to 4 (the most), relative to the state with the most. */
function shade(count: number, max: number): number {
  if (!count || !max) return 0;
  return Math.max(1, Math.ceil((count / max) * 4));
}

/**
 * Admin only: the United States with the number of saved resumes in each state. Picking a
 * state (click, Enter or Space, or the list under the map) emits its code.
 */
@Component({
  selector: 'br-us-state-map',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './us-state-map.html',
  styleUrl: './us-state-map.scss',
})
export class UsStateMap {
  /** Resumes per state code, e.g. { NJ: 5, NY: 6 }. Missing states have none. */
  readonly counts = input.required<Readonly<Record<string, number>>>();
  readonly outsideUs = input(0);
  readonly noState = input(0);
  /** The state currently shown in the list ('' for all). */
  readonly selected = input('');
  readonly pick = output<string>();

  protected readonly height = US_MAP_HEIGHT;
  protected readonly outsideUsCode = OUTSIDE_US;
  protected readonly noStateCode = NO_STATE;

  private readonly max = computed(() => Math.max(0, ...Object.values(this.counts())));

  protected readonly states = computed(() =>
    US_STATE_SHAPES.map((s) => {
      const count = this.counts()[s.code] ?? 0;
      return {
        ...s,
        name: usStateName(s.code),
        count,
        shade: shade(count, this.max()),
        small: SMALL_STATES.includes(s.code),
      };
    }),
  );

  protected readonly callouts = computed(() =>
    SMALL_STATES.map((code, i) => {
      const state = this.states().find((s) => s.code === code)!;
      return { ...state, bx: CALLOUT_X, by: CALLOUT_TOP + i * CALLOUT_STEP };
    }),
  );

  /** States with resumes, most first, for the list under the map. */
  protected readonly ranked = computed(() =>
    this.states()
      .filter((s) => s.count > 0)
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
  );

  protected readonly legend = computed(() => {
    const max = this.max();
    return [1, 2, 3, 4].map((level) => ({
      level,
      from: Math.floor(((level - 1) / 4) * max) + 1,
      to: Math.floor((level / 4) * max),
    }));
  });

  protected choose(code: string, count: number): void {
    if (count > 0) this.pick.emit(code);
  }

  protected onKey(event: KeyboardEvent, code: string, count: number): void {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.choose(code, count);
    }
  }

  protected label(name: string, count: number): string {
    return `${name}: ${count} ${count === 1 ? 'resume' : 'resumes'}`;
  }
}
