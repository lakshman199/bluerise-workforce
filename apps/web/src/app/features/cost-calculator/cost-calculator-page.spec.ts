import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { CALC_HEADLINE } from './cost-calculator-content';
import { CostCalculatorPage } from './cost-calculator-page';

describe('CostCalculatorPage', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [CostCalculatorPage],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([
          { path: 'contact', children: [] },
          { path: 'employers', children: [] },
        ]),
      ],
    });
  });

  async function render() {
    const fixture = TestBed.createComponent(CostCalculatorPage);
    await fixture.whenStable();
    return { fixture, root: fixture.nativeElement as HTMLElement };
  }

  const text = (root: HTMLElement, id: string) =>
    root.querySelector(`[data-testid="${id}"]`)?.textContent?.trim();

  it('shows the example estimate on load', async () => {
    const { root } = await render();

    expect(root.querySelector('h1')?.textContent).toContain(
      CALC_HEADLINE.replace('.', ''),
    );
    expect(text(root, 'calc-wages')).toBe('$18,844');
    expect(text(root, 'calc-burden')).toBe('$3,618');
    expect(text(root, 'calc-fee')).toBe('$1,696');
    expect(text(root, 'calc-total')).toBe('$24,158');
    // No formula or percentage lines under the amounts.
    expect(root.textContent).not.toContain('hrs/week');
    expect(root.textContent).not.toContain('of cash wages');
    expect(root.textContent).not.toContain('/yr');
  });

  it('lists what the hard costs cover without rates or amounts', async () => {
    const { root } = await render();
    const items = [...root.querySelectorAll('.calc__covered li')].map((li) =>
      li.textContent?.trim(),
    );

    expect(items).toContain('Employer FICA (Social Security & Medicare)');
    expect(items).toContain('Workers’ compensation (Restaurant)');
    expect(items.join(' ')).not.toMatch(/[$%]|\d/);
    expect(root.querySelector('.calc__burden table')).toBeNull();
    expect(root.textContent).toContain('not a final quote');
  });

  it('recalculates when the visitor changes an input', async () => {
    const { fixture, root } = await render();
    const workers = root.querySelector<HTMLInputElement>('#calc-workers')!;

    workers.value = '4';
    workers.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    // Half the workers → half the wages: 4 × 17 × 32 × 4.33 = $9,422
    expect(text(root, 'calc-wages')).toBe('$9,422');
  });

  it('asks for the business name only when Other is chosen', async () => {
    const { fixture, root } = await render();
    expect(root.querySelector('#calc-other')).toBeNull();

    const select = root.querySelector<HTMLSelectElement>('#calc-business')!;
    select.value = 'other';
    select.dispatchEvent(new Event('change'));
    await fixture.whenStable();

    expect(root.querySelector('#calc-other')).not.toBeNull();
  });

  it('links to the contact page and back to Employers, with no lead form', async () => {
    const { root } = await render();

    expect(root.querySelector('a[href="/contact"]')).not.toBeNull();
    expect(root.querySelector('a[href="/employers"]')).not.toBeNull();
    expect(root.querySelector('input[type="tel"], input[type="email"]')).toBeNull();
  });
});
