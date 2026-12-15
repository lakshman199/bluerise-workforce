/**
 * ============================================================================
 *  BlueRise cost calculator — PRICING NUMBERS
 * ============================================================================
 *
 *  This is the ONE file to edit when a rate or price changes.
 *  Change a number, save the file, and the /cost-calculator page updates.
 *
 *  - Percentages are written as plain numbers: 7.65 means 7.65%.
 *  - Every percentage is applied to the business's monthly cash wages.
 *  - Keep the commas and quotes exactly as they are; only change the numbers
 *    (or the text inside quotes).
 *
 *  Source: BlueRise EOR Hard Cost & Pricing Model (Excel) and the pricing
 *  assumptions saved in the BlueRise Cost Check tool (November 2026).
 *  These are estimates, not final prices from the insurance partner.
 * ============================================================================
 */

/** Weeks in an average month. 52 weeks ÷ 12 months ≈ 4.33. */
export const WEEKS_PER_MONTH = 4.33;

/** BlueRise service fee, % of monthly cash wages. */
export const SERVICE_FEE_PERCENT = 9;

/**
 * Employer hard costs, % of monthly cash wages.
 * Workers' compensation is separate (below) because it depends on the business type.
 */
export const HARD_COST_RATES = {
  /** Employer FICA: 6.2% Social Security + 1.45% Medicare. */
  fica: 7.65,
  /** NJ state unemployment (SUTA) + temporary disability (TDI) + family leave (FLI). */
  suta: 3.3,
  /** Federal unemployment tax (FUTA), effective rate. */
  futa: 0.6,
  /** NJ earned sick leave reserve: 1 hour per 30 hours worked, up to 40 hours a year. */
  sick: 2.5,
  /** BlueRise commercial liability insurance and payroll admin/software. */
  admin: 1.5,
  /** Cost of paying wages before the client pays the Net 30 invoice. */
  float: 1.25,
} as const;

/**
 * Workers' compensation, dollars per $100 of wages, by business type.
 * 2.4 means $2.40 for every $100 of wages (the same as 2.4% of wages).
 * To add a business type, add a line here AND in BUSINESS_TYPES below.
 */
export const WORKERS_COMP_RATES = {
  restaurant: 2.4,
  retail: 1.0,
  salon: 0.8,
  carwash: 3.0,
  snow: 5.0,
  construction: 7.5,
  cleaning: 3.5,
  healthcare: 1.0,
  it: 0.2,
  manufacturing: 3.5,
  other: 2.0,
} as const;

export type BusinessType = keyof typeof WORKERS_COMP_RATES;

/** Business types shown in the dropdown, in this order. */
export const BUSINESS_TYPES: readonly { value: BusinessType; label: string }[] = [
  { value: 'restaurant', label: 'Restaurant' },
  { value: 'retail', label: 'Convenience store / retail' },
  { value: 'salon', label: 'Nail or beauty salon' },
  { value: 'carwash', label: 'Car wash' },
  { value: 'snow', label: 'Snow removal / landscaping' },
  { value: 'construction', label: 'Painting / construction' },
  { value: 'cleaning', label: 'Cleaning' },
  { value: 'healthcare', label: 'Healthcare practice' },
  { value: 'it', label: 'IT services' },
  { value: 'manufacturing', label: 'Manufacturing' },
  { value: 'other', label: 'Other' },
] as const;

/** Example numbers the page opens with. Visitors change them to their own. */
export const DEFAULT_INPUTS = {
  businessType: 'restaurant' as BusinessType,
  workers: 8,
  hourlyPay: 17,
  hoursPerWeek: 32,
};

/** Limits for the input boxes. */
export const INPUT_LIMITS = {
  workers: { min: 1, max: 500 },
  hourlyPay: { min: 0, max: 500 },
  hoursPerWeek: { min: 1, max: 80 },
} as const;
