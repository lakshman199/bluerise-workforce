/**
 * Cost calculator page copy. Figures are estimates for comparison, never a quote.
 * Pricing numbers live in cost-calculator-rates.ts, not here.
 */

export const CALC_EYEBROW = 'Employer price check';
export const CALC_HEADLINE = 'Estimate your monthly cost with BlueRise.';
export const CALC_INTRO =
  'Enter your team size, pay, and hours to see an estimate of your monthly wages, employer costs, and the BlueRise service fee in one Net 30 invoice.';

export const CALC_FORM_TITLE = 'Your business';
export const CALC_FORM_NOTE = 'Example numbers are filled in. Change them to yours.';
export const CALC_OTHER_LABEL = 'What kind of business is it?';
export const CALC_OTHER_PLACEHOLDER = 'e.g. Bakery, Auto repair, Daycare';

export const CALC_RESULT_TITLE = 'Your estimate';
export const CALC_WAGES_LABEL = 'Monthly cash wages';
export const CALC_BURDEN_LABEL = 'Employer hard costs';
export const CALC_BURDEN_SHOW = 'See cost breakdown';
export const CALC_BURDEN_HIDE = 'Hide cost breakdown';
export const CALC_FEE_LABEL = 'BlueRise service fee';
export const CALC_TOTAL_LABEL = 'Total monthly cost';
export const CALC_TOTAL_NOTE = 'Net 30 invoice';

export const CALC_DISCLAIMER =
  'These figures are estimates based on the BlueRise cost model and New Jersey employer rates, not a final quote. Your exact price is confirmed after we review your payroll details. Payroll taxes and workers’ compensation are required by law whether or not you use BlueRise.';

export const CALC_INCLUDED_TITLE = 'What the service fee covers';
export const CALC_INCLUDED: readonly { title: string; body: string }[] = [
  {
    title: 'Payroll done for you',
    body: 'Paychecks, tax filing, W-2s, direct deposit or pay cards.',
  },
  {
    title: 'Compliance covered',
    body: 'Required forms, overtime rules, and new-hire paperwork handled.',
  },
  { title: 'Timekeeping', body: 'Clock-ins flow straight into payroll.' },
  {
    title: 'Benefits and 401(k)',
    body: 'Offer retirement savings and manage enrollment without paperwork.',
  },
] as const;

export const CALC_CTA_TITLE = 'Want exact numbers for your business?';
export const CALC_CTA_BODY =
  'Talk to our team and we will prepare a quote based on your actual payroll.';
export const CALC_PRIMARY_CTA = 'Talk to Our Team';
export const CALC_PRIMARY_HREF = '/contact';
export const CALC_SECONDARY_CTA = 'Back to Employers';
export const CALC_SECONDARY_HREF = '/employers';

export const CALC_SEO_TITLE = 'Cost Calculator';
export const CALC_SEO_DESCRIPTION =
  'Estimate your monthly cost with BlueRise Workforce: cash wages, employer taxes and insurance, and the BlueRise service fee in one Net 30 invoice.';
