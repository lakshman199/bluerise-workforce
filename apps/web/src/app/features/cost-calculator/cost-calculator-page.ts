import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { emphasize } from '../../shared/emphasize';
import {
  CALC_BURDEN_HIDE,
  CALC_BURDEN_LABEL,
  CALC_BURDEN_SHOW,
  CALC_CTA_BODY,
  CALC_CTA_TITLE,
  CALC_DISCLAIMER,
  CALC_EYEBROW,
  CALC_FEE_LABEL,
  CALC_FORM_NOTE,
  CALC_FORM_TITLE,
  CALC_HEADLINE,
  CALC_INCLUDED,
  CALC_INCLUDED_TITLE,
  CALC_INTRO,
  CALC_OTHER_LABEL,
  CALC_OTHER_PLACEHOLDER,
  CALC_PRIMARY_CTA,
  CALC_PRIMARY_HREF,
  CALC_RESULT_TITLE,
  CALC_SECONDARY_CTA,
  CALC_SECONDARY_HREF,
  CALC_TOTAL_LABEL,
  CALC_TOTAL_NOTE,
  CALC_WAGES_LABEL,
} from './cost-calculator-content';
import {
  BUSINESS_TYPES,
  type BusinessType,
  DEFAULT_INPUTS,
  INPUT_LIMITS,
} from './cost-calculator-rates';
import { estimateCost, safeNumber } from './cost-calculator';

const money = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

@Component({
  selector: 'br-cost-calculator-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  templateUrl: './cost-calculator-page.html',
  styleUrl: './cost-calculator-page.scss',
})
export class CostCalculatorPage {
  protected readonly eyebrow = CALC_EYEBROW;
  protected readonly headlineHtml = emphasize(CALC_HEADLINE, 'monthly cost');
  protected readonly intro = CALC_INTRO;
  protected readonly formTitle = CALC_FORM_TITLE;
  protected readonly formNote = CALC_FORM_NOTE;
  protected readonly otherLabel = CALC_OTHER_LABEL;
  protected readonly otherPlaceholder = CALC_OTHER_PLACEHOLDER;
  protected readonly resultTitle = CALC_RESULT_TITLE;
  protected readonly wagesLabel = CALC_WAGES_LABEL;
  protected readonly burdenLabel = CALC_BURDEN_LABEL;
  protected readonly burdenShow = CALC_BURDEN_SHOW;
  protected readonly burdenHide = CALC_BURDEN_HIDE;
  protected readonly feeLabel = CALC_FEE_LABEL;
  protected readonly totalLabel = CALC_TOTAL_LABEL;
  protected readonly totalNote = CALC_TOTAL_NOTE;
  protected readonly disclaimer = CALC_DISCLAIMER;
  protected readonly includedTitle = CALC_INCLUDED_TITLE;
  protected readonly included = CALC_INCLUDED;
  protected readonly ctaTitle = CALC_CTA_TITLE;
  protected readonly ctaBody = CALC_CTA_BODY;
  protected readonly primaryCta = CALC_PRIMARY_CTA;
  protected readonly primaryHref = CALC_PRIMARY_HREF;
  protected readonly secondaryCta = CALC_SECONDARY_CTA;
  protected readonly secondaryHref = CALC_SECONDARY_HREF;

  protected readonly businessTypes = BUSINESS_TYPES;
  protected readonly limits = INPUT_LIMITS;

  protected readonly businessType = signal<BusinessType>(DEFAULT_INPUTS.businessType);
  protected readonly otherBusiness = signal('');
  protected readonly workers = signal<number>(DEFAULT_INPUTS.workers);
  protected readonly hourlyPay = signal<number>(DEFAULT_INPUTS.hourlyPay);
  protected readonly hoursPerWeek = signal<number>(DEFAULT_INPUTS.hoursPerWeek);
  protected readonly burdenOpen = signal(false);

  protected readonly businessLabel = computed(() => {
    const type = this.businessType();
    if (type === 'other' && this.otherBusiness().trim()) {
      return this.otherBusiness().trim();
    }
    return BUSINESS_TYPES.find((b) => b.value === type)?.label ?? 'Other';
  });

  protected readonly estimate = computed(() =>
    estimateCost(
      {
        businessType: this.businessType(),
        workers: this.workers(),
        hourlyPay: this.hourlyPay(),
        hoursPerWeek: this.hoursPerWeek(),
      },
      this.businessLabel(),
    ),
  );

  protected money(value: number): string {
    return money.format(Math.round(value));
  }

  protected onBusinessType(event: Event): void {
    this.businessType.set((event.target as HTMLSelectElement).value as BusinessType);
  }

  protected onOther(event: Event): void {
    this.otherBusiness.set((event.target as HTMLInputElement).value);
  }

  protected onNumber(
    field: 'workers' | 'hourlyPay' | 'hoursPerWeek',
    event: Event,
  ): void {
    const value = safeNumber((event.target as HTMLInputElement).value);
    const max = INPUT_LIMITS[field].max;
    this[field].set(Math.min(value, max));
  }

  protected stepWorkers(delta: number): void {
    const { min, max } = INPUT_LIMITS.workers;
    this.workers.update((n) => Math.min(max, Math.max(min, Math.round(n) + delta)));
  }

  protected toggleBurden(event: Event): void {
    this.burdenOpen.set((event.target as HTMLDetailsElement).open);
  }
}
