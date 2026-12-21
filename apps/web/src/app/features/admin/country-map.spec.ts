import { provideZonelessChangeDetection } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { CountryMap } from './country-map';

describe('CountryMap', () => {
  let fixture: ComponentFixture<CountryMap>;
  let root: HTMLElement;
  let picked: string[];

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [CountryMap],
      providers: [provideZonelessChangeDetection()],
    });
    fixture = TestBed.createComponent(CountryMap);
    fixture.componentRef.setInput('country', 'IN');
    fixture.componentRef.setInput('cities', [
      { city: 'Pune', count: 2 },
      { city: 'Delhi', count: 1 },
    ]);
    fixture.componentRef.setInput('noCity', 1);
    fixture.componentRef.setInput('total', 4);
    fixture.componentRef.setInput('selected', 'pune');
    picked = [];
    fixture.componentInstance.pick.subscribe((city) => picked.push(city));
    await fixture.whenStable();
    root = fixture.nativeElement as HTMLElement;
  });

  it('draws the country with its total', () => {
    const svg = root.querySelector('svg')!;
    expect(svg.getAttribute('aria-label')).toBe('Outline of India: 4 saved resumes');
    expect(root.querySelector('.country__shape')?.getAttribute('d')).toMatch(/^M/);
    expect(root.querySelector('.country__total')?.textContent?.trim()).toBe('4');
  });

  it('lists its cities as buttons and says how many have no city', () => {
    const chips = [...root.querySelectorAll<HTMLButtonElement>('.map__chip')];
    expect(chips.map((c) => c.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      'Pune 2',
      'Delhi 1',
    ]);
    // The picked city matches whatever its case.
    expect(chips[0]!.getAttribute('aria-pressed')).toBe('true');
    chips[1]!.click();
    expect(picked).toEqual(['Delhi']);
    expect(root.textContent).toContain('1 resume has no city.');
  });
});
