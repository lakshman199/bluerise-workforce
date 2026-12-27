import { provideZonelessChangeDetection } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { WorldGlobe } from './world-globe';

describe('WorldGlobe', () => {
  let fixture: ComponentFixture<WorldGlobe>;
  let root: HTMLElement;
  let picked: string[];

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [WorldGlobe],
      providers: [provideZonelessChangeDetection()],
    });
    fixture = TestBed.createComponent(WorldGlobe);
    fixture.componentRef.setInput('counts', { US: 8, IN: 3, BR: 1 });
    fixture.componentRef.setInput('noCountry', 2);
    picked = [];
    fixture.componentInstance.pick.subscribe((code) => picked.push(code));
    await fixture.whenStable();
    root = fixture.nativeElement as HTMLElement;
  });

  const country = (code: string) =>
    root.querySelector<SVGPathElement>(`path[data-country="${code}"]`);
  const svg = () => root.querySelector<SVGSVGElement>('svg')!;

  it('draws the countries facing us, shaded by how many resumes each has', () => {
    // It starts over the Atlantic: the Americas are in view, India is round the back.
    expect(country('US')?.getAttribute('data-shade')).toBe('4');
    expect(country('BR')?.getAttribute('data-shade')).toBe('1');
    expect(country('CA')?.getAttribute('data-shade')).toBe('0');
    expect(country('IN')).toBeNull();
    expect(country('US')?.querySelector('title')?.textContent).toBe(
      'United States: 8 resumes',
    );
    expect(root.querySelector('.globe__badges')?.textContent).toContain('8');
  });

  it('lists countries as buttons, most resumes first, with No country given', () => {
    const chips = [...root.querySelectorAll<HTMLButtonElement>('.map__chip')];
    expect(chips.map((c) => c.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      'United States 8',
      'India 3',
      'Brazil 1',
      'No country given 2',
    ]);
    chips[1]!.click();
    chips[3]!.click();
    expect(picked).toEqual(['IN', 'NONE']);
  });

  it('picks a country with resumes on click, but not after a drag', () => {
    country('CA')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    country('US')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(picked).toEqual(['US']);

    const down = new MouseEvent('pointerdown', { clientX: 100, clientY: 100, button: 0 });
    svg().dispatchEvent(down);
    svg().dispatchEvent(new MouseEvent('pointermove', { clientX: 160, clientY: 100 }));
    svg().dispatchEvent(new MouseEvent('pointerup'));
    country('US')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(picked).toEqual(['US']);
  });

  it('turns with the arrow keys', async () => {
    const before = country('US')!.getAttribute('d');
    svg().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    await fixture.whenStable();
    expect(country('US')!.getAttribute('d')).not.toBe(before);
  });

  it('turns to face the picked country, and hides the list when small', async () => {
    fixture.componentRef.setInput('selected', 'IN');
    fixture.componentRef.setInput('compact', true);
    await fixture.whenStable();
    expect(country('IN')?.classList).toContain('globe__country--on');
    expect(root.querySelector('.map__chips')).toBeNull();
    expect(root.querySelector('.globe__badges')).toBeNull();
  });

  it('starts facing the home country without picking it', async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [WorldGlobe],
      providers: [provideZonelessChangeDetection()],
    });
    const home = TestBed.createComponent(WorldGlobe);
    home.componentRef.setInput('counts', { US: 8, IN: 3 });
    home.componentRef.setInput('home', 'IN');
    const homePicked: string[] = [];
    home.componentInstance.pick.subscribe((code) => homePicked.push(code));
    await home.whenStable();
    const el = home.nativeElement as HTMLElement;

    // India faces us now; Brazil, which faces us at the usual start, is round the back.
    expect(el.querySelector('path[data-country="IN"]')).not.toBeNull();
    expect(el.querySelector('path[data-country="BR"]')).toBeNull();
    expect(homePicked).toEqual([]);
  });
});
