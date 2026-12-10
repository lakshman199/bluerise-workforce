/**
 * The cost calculation. Pure functions with no Angular dependency, so the math is easy
 * to test and stays identical to the BlueRise EOR Hard Cost & Pricing Model (Excel):
 *
 *   monthly wages  = workers × hourly pay × hours per week × weeks per month
 *   hard cost      = monthly wages × (sum of hard cost rates + workers' comp rate) ÷ 100
 *   service fee    = monthly wages × service fee % ÷ 100
 *   employer costs = hard cost + service fee                   (shown as one line)
 *   monthly total  = monthly wages + employer costs            (the Net 30 invoice)
 *
 * The numbers themselves live in cost-calculator-rates.ts.
 */
import {
  type BusinessType,
  HARD_COST_RATES,
  SERVICE_FEE_PERCENT,
  WEEKS_PER_MONTH,
  WORKERS_COMP_RATES,
} from './cost-calculator-rates';

export interface CostInputs {
  businessType: BusinessType;
  workers: number;
  hourlyPay: number;
  hoursPerWeek: number;
}

export interface CostRates {
  weeksPerMonth: number;
  serviceFeePercent: number;
  hardCosts: Readonly<Record<keyof typeof HARD_COST_RATES, number>>;
  workersComp: Readonly<Record<BusinessType, number>>;
}

export interface BurdenLine {
  key: string;
  label: string;
  detail: string;
  /** % of monthly cash wages. */
  ratePercent: number;
  monthly: number;
}

export interface CostEstimate {
  monthlyWages: number;
  burdenLines: readonly BurdenLine[];
  burdenPercent: number;
  hardCostMonthly: number;
  serviceFeePercent: number;
  serviceFeeMonthly: number;
  /** What the page shows as "Employer costs": hard costs + the service fee, combined. */
  employerCostsMonthly: number;
  totalMonthly: number;
  /** Total as % of cash wages, e.g. 128.2. */
  totalPercentOfWages: number;
}

export const BLUERISE_RATES: CostRates = {
  weeksPerMonth: WEEKS_PER_MONTH,
  serviceFeePercent: SERVICE_FEE_PERCENT,
  hardCosts: HARD_COST_RATES,
  workersComp: WORKERS_COMP_RATES,
};

/** Turns any typed value into a usable non-negative number. */
export function safeNumber(value: unknown): number {
  const n = typeof value === 'number' ? value : parseFloat(String(value));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function monthlyWages(
  inputs: CostInputs,
  rates: CostRates = BLUERISE_RATES,
): number {
  return (
    safeNumber(inputs.workers) *
    safeNumber(inputs.hourlyPay) *
    safeNumber(inputs.hoursPerWeek) *
    rates.weeksPerMonth
  );
}

function burdenLines(
  businessType: BusinessType,
  businessLabel: string,
  wages: number,
  rates: CostRates,
): BurdenLine[] {
  const wc = rates.workersComp[businessType] ?? rates.workersComp.other;
  const line = (
    key: string,
    label: string,
    detail: string,
    ratePercent: number,
  ): BurdenLine => ({
    key,
    label,
    detail,
    ratePercent,
    monthly: (wages * ratePercent) / 100,
  });
  const h = rates.hardCosts;

  return [
    line(
      'fica',
      'Employer FICA (Social Security & Medicare)',
      '6.2% Social Security + 1.45% Medicare',
      h.fica,
    ),
    line(
      'suta',
      'NJ SUTA + TDI / FLI',
      'NJ unemployment, disability and family leave',
      h.suta,
    ),
    line(
      'futa',
      'Federal unemployment (FUTA)',
      'Federal unemployment tax, effective rate',
      h.futa,
    ),
    line(
      'wc',
      `Workers’ compensation (${businessLabel})`,
      `About $${wc.toFixed(2)} per $100 of wages for this business type`,
      wc,
    ),
    line(
      'sick',
      'NJ earned sick leave reserve',
      '1 hour per 30 hours worked, up to 40 hours a year',
      h.sick,
    ),
    line(
      'admin',
      'Commercial liability & payroll admin',
      'Business insurance and payroll software',
      h.admin,
    ),
    line(
      'float',
      'Working capital float (we pay wages before you pay us)',
      'Cost of paying wages before you pay the invoice',
      h.float,
    ),
    line(
      'mec',
      'MEC health plan (voluntary)',
      'Paid by the employee through payroll deduction',
      0,
    ),
  ];
}

export function estimateCost(
  inputs: CostInputs,
  businessLabel: string,
  rates: CostRates = BLUERISE_RATES,
): CostEstimate {
  const wages = monthlyWages(inputs, rates);
  const lines = burdenLines(inputs.businessType, businessLabel, wages, rates);
  const burdenPercent = lines.reduce((sum, l) => sum + l.ratePercent, 0);
  const hardCostMonthly = (wages * burdenPercent) / 100;
  const serviceFeeMonthly = (wages * rates.serviceFeePercent) / 100;

  return {
    monthlyWages: wages,
    burdenLines: lines,
    burdenPercent,
    hardCostMonthly,
    serviceFeePercent: rates.serviceFeePercent,
    serviceFeeMonthly,
    employerCostsMonthly: hardCostMonthly + serviceFeeMonthly,
    totalMonthly: wages + hardCostMonthly + serviceFeeMonthly,
    totalPercentOfWages: 100 + burdenPercent + rates.serviceFeePercent,
  };
}
