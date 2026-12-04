import {
  BLUERISE_RATES,
  estimateCost,
  monthlyWages,
  safeNumber,
} from './cost-calculator';
import {
  DEFAULT_INPUTS,
  HARD_COST_RATES,
  WORKERS_COMP_RATES,
} from './cost-calculator-rates';

describe('cost calculator math', () => {
  it('computes monthly wages as workers × pay × hours × 4.33', () => {
    // 8 × $17 × 32 × 4.33 = $18,844.16
    expect(monthlyWages(DEFAULT_INPUTS)).toBeCloseTo(18844.16, 2);
  });

  it('matches the worked restaurant example from the cost model', () => {
    const e = estimateCost(DEFAULT_INPUTS, 'Restaurant');

    // Restaurant burden: 7.65 + 3.3 + 0.6 + 2.4 (WC) + 2.5 + 1.5 + 1.25 + 0 (MEC) = 19.2%
    expect(e.burdenPercent).toBeCloseTo(19.2, 6);
    expect(e.hardCostMonthly).toBeCloseTo(3618.08, 2);
    expect(e.serviceFeePercent).toBe(9);
    expect(e.serviceFeeMonthly).toBeCloseTo(1695.97, 2);
    expect(e.employerCostsMonthly).toBeCloseTo(5314.05, 2);
    expect(e.totalMonthly).toBeCloseTo(24158.21, 2);
    expect(e.totalPercentOfWages).toBeCloseTo(128.2, 6);
  });

  it('itemizes every hard cost line and they add up to the total', () => {
    const e = estimateCost(DEFAULT_INPUTS, 'Restaurant');
    const sum = e.burdenLines.reduce((s, l) => s + l.monthly, 0);

    expect(e.burdenLines.map((l) => l.key)).toEqual([
      'fica',
      'suta',
      'futa',
      'wc',
      'sick',
      'admin',
      'float',
      'mec',
    ]);
    expect(sum).toBeCloseTo(e.hardCostMonthly, 6);
    expect(e.burdenLines.find((l) => l.key === 'wc')?.label).toContain('Restaurant');
  });

  it('uses the workers’ comp rate for the chosen business type', () => {
    const construction = estimateCost(
      { ...DEFAULT_INPUTS, businessType: 'construction' },
      'x',
    );
    const base = Object.values(HARD_COST_RATES).reduce((s, r) => s + r, 0);

    expect(construction.burdenPercent).toBeCloseTo(
      base + WORKERS_COMP_RATES.construction,
      6,
    );
  });

  it('treats blank or negative input as zero instead of failing', () => {
    expect(safeNumber('')).toBe(0);
    expect(safeNumber(-3)).toBe(0);
    expect(safeNumber('abc')).toBe(0);
    expect(estimateCost({ ...DEFAULT_INPUTS, workers: 0 }, 'x').totalMonthly).toBe(0);
  });

  it('reads its numbers from the rates file', () => {
    expect(BLUERISE_RATES.weeksPerMonth).toBe(4.33);
    expect(BLUERISE_RATES.hardCosts).toBe(HARD_COST_RATES);
    expect(BLUERISE_RATES.workersComp).toBe(WORKERS_COMP_RATES);
  });
});
