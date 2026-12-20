import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import { countryName } from '@bluerise/shared-types';
import { geoArea, geoCentroid, geoDistance, geoMercator, geoPath } from 'd3-geo';
import type { MultiPolygon } from 'geojson';

import { WORLD_SHAPES } from './world-shapes';

const WIDTH = 600;
const HEIGHT = 360;
const PAD = 16;
/** Islands and territories further than this (radians, about 25°) from the mainland don't
 * shrink the drawing; they may fall outside it. */
const NEAR = 0.45;

/**
 * The country's outline, fitted to the drawing around its mainland, and where the middle
 * of the mainland is (for the total).
 */
function outline(code: string): { d: string; x: number; y: number } | null {
  const shape = WORLD_SHAPES.find((s) => s.c === code);
  if (!shape) return null;
  const area = (poly: [number, number][][]) =>
    geoArea({ type: 'Polygon', coordinates: poly });
  const biggest = shape.p.reduce((best, poly) => (area(poly) > area(best) ? poly : best));
  const centre = geoCentroid({ type: 'Polygon', coordinates: biggest });
  const near: MultiPolygon = {
    type: 'MultiPolygon',
    coordinates: shape.p.filter(
      (poly) =>
        geoDistance(geoCentroid({ type: 'Polygon', coordinates: poly }), centre) < NEAR,
    ),
  };
  const projection = geoMercator()
    .rotate([-centre[0], 0])
    .fitExtent(
      [
        [PAD, PAD],
        [WIDTH - PAD, HEIGHT - PAD],
      ],
      near,
    );
  const d = geoPath(projection)({ type: 'MultiPolygon', coordinates: shape.p }) ?? '';
  const [x, y] = projection(centre) ?? [WIDTH / 2, HEIGHT / 2];
  return { d, x, y };
}

/**
 * Admin only: one country (other than the US) with how many resumes each of its cities
 * has. Picking a city emits its name.
 */
@Component({
  selector: 'br-country-map',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './country-map.html',
  styleUrl: './country-map.scss',
})
export class CountryMap {
  /** ISO country code, such as "IN". */
  readonly country = input.required<string>();
  readonly cities = input.required<readonly { city: string; count: number }[]>();
  readonly noCity = input(0);
  readonly total = input(0);
  /** The city currently shown in the list ('' for all). */
  readonly selected = input('');
  readonly pick = output<string>();

  protected readonly width = WIDTH;
  protected readonly height = HEIGHT;
  protected readonly name = computed(() => countryName(this.country()) || this.country());
  protected readonly outline = computed(() => outline(this.country()));

  protected isSelected(city: string): boolean {
    return city.toLowerCase() === this.selected().toLowerCase();
  }
}
