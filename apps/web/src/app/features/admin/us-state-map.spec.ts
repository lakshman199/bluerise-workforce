import { provideZonelessChangeDetection } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { UsStateMap } from './us-state-map';

describe('UsStateMap', () => {
  let fixture: ComponentFixture<UsStateMap>;
  let root: HTMLElement;
  let picked: string[];

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [UsStateMap],
      providers: [provideZonelessChangeDetection()],
    });
    fixture = TestBed.createComponent(UsStateMap);
    fixture.componentRef.setInput('counts', { NY: 8, NJ: 5, TX: 2 });
    fixture.componentRef.setInput('outsideUs', 1);
    fixture.componentRef.setInput('selected', 'TX');
    picked = [];
    fixture.componentInstance.pick.subscribe((code) => picked.push(code));
    await fixture.whenStable();
    root = fixture.nativeElement as HTMLElement;
  });

  const state = (code: string) =>
    root.querySelector<SVGPathElement>(`path[data-state="${code}"]`)!;

  it('draws all 50 states and DC, shaded by how many resumes each has', () => {
    expect(root.querySelectorAll('path.map__state')).toHaveLength(51);
    expect(state('NY').getAttribute('data-shade')).toBe('4');
    expect(state('NJ').getAttribute('data-shade')).toBe('3');
    expect(state('TX').getAttribute('data-shade')).toBe('1');
    expect(state('CA').getAttribute('data-shade')).toBe('0');
  });

  it('writes the number on big states and in a labelled box for small ones', () => {
    const labels = root.querySelector('.map__labels')!.textContent!.replace(/\s+/g, ' ');
    expect(labels).toContain('NY 8');
    expect(labels).toContain('TX 2');
    expect(labels).not.toContain('NJ');
    expect(root.querySelector('.map__callout[data-state="NJ"]')?.textContent).toContain(
      'NJ 5',
    );
  });

  it('lets people pick only states with resumes, by click or keyboard', () => {
    const ny = state('NY');
    expect(ny.getAttribute('role')).toBe('button');
    expect(ny.getAttribute('tabindex')).toBe('0');
    expect(ny.getAttribute('aria-label')).toBe('New York: 8 resumes');
    expect(state('CA').getAttribute('tabindex')).toBeNull();

    ny.dispatchEvent(new MouseEvent('click'));
    state('CA').dispatchEvent(new MouseEvent('click'));
    state('TX').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(picked).toEqual(['NY', 'TX']);
    expect(state('TX').getAttribute('aria-pressed')).toBe('true');
    expect(state('TX').classList).toContain('map__state--on');
  });

  it('also lists the states as buttons, most resumes first, with Outside the US', () => {
    const chips = [...root.querySelectorAll<HTMLButtonElement>('.map__chip')];
    expect(chips.map((c) => c.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      'New York 8',
      'New Jersey 5',
      'Texas 2',
      'Outside the US 1',
    ]);
    chips[3]!.click();
    expect(picked).toEqual(['OUTSIDE_US']);
  });
});
