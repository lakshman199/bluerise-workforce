import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  type CompanyLookup,
  type MyEmployerLink,
  WORK_EMAIL_CODE_MINUTES,
  emailMatchesDomain,
} from '@bluerise/shared-types';

import { toApiError } from '../../../core/api/api-error';
import { EmployerLinkService } from '../../../core/api/employer.service';
import { sixDigitCode, validationMessage } from '../auth-validation';
import { FieldError } from '../field-error';
import { FormAlert } from '../form-alert';

type Step = 'loading' | 'linked' | 'code' | 'choose' | 'verify';

/**
 * "Your employer" on My account: a worker enters their employer's company code, then
 * confirms a code sent to their company email, or asks the employer to approve them.
 */
@Component({
  selector: 'br-employer-link-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, FieldError, FormAlert],
  templateUrl: './employer-link-card.html',
  styleUrl: '../auth-card.scss',
})
export class EmployerLinkCard {
  private readonly api = inject(EmployerLinkService);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly step = signal<Step>('loading');
  protected readonly link = signal<MyEmployerLink | null>(null);
  protected readonly company = signal<CompanyLookup | null>(null);
  protected readonly sentTo = signal('');
  protected readonly busy = signal(false);
  protected readonly failure = signal<string | null>(null);
  protected readonly notice = signal<string | null>(null);
  protected readonly minutes = WORK_EMAIL_CODE_MINUTES;

  protected readonly codeForm = this.fb.group({
    companyCode: ['', [Validators.required, Validators.maxLength(32)]],
  });
  protected readonly emailForm = this.fb.group({
    workEmail: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
  });
  protected readonly verifyForm = this.fb.group({
    code: ['', [Validators.required, sixDigitCode]],
  });

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      const link = await this.api.mine();
      this.link.set(link);
      this.step.set(link ? 'linked' : 'code');
    } catch (error) {
      this.failure.set(toApiError(error).message);
      this.step.set('code');
    }
  }

  protected errorFor(errors: Parameters<typeof validationMessage>[0]): string {
    return validationMessage(errors);
  }

  protected async findCompany(): Promise<void> {
    if (this.codeForm.invalid) {
      this.codeForm.markAllAsTouched();
      return;
    }
    await this.run(async () => {
      const company = await this.api.lookup(this.codeForm.getRawValue().companyCode);
      this.company.set(company);
      this.emailForm.reset();
      this.step.set('choose');
    });
  }

  protected async sendCode(): Promise<void> {
    const company = this.company();
    if (!company) return;
    const workEmail = this.emailForm.getRawValue().workEmail.trim();
    if (this.emailForm.invalid) {
      this.emailForm.markAllAsTouched();
      return;
    }
    if (company.emailDomain && !emailMatchesDomain(workEmail, company.emailDomain)) {
      this.failure.set(`Use your company email ending in @${company.emailDomain}.`);
      return;
    }
    await this.run(async () => {
      const linked = await this.api.sendWorkEmailCode(company.companyCode, workEmail);
      if (linked) {
        this.linked(linked, `You are now linked to ${linked.companyName}.`);
        return;
      }
      this.sentTo.set(workEmail);
      this.verifyForm.reset();
      this.step.set('verify');
      this.notice.set(`We sent a 6-digit code to ${workEmail}.`);
    });
  }

  protected async confirm(): Promise<void> {
    const company = this.company();
    if (!company) return;
    if (this.verifyForm.invalid) {
      this.verifyForm.markAllAsTouched();
      return;
    }
    await this.run(async () => {
      const linked = await this.api.confirmWorkEmail(
        company.companyCode,
        this.sentTo(),
        this.verifyForm.getRawValue().code,
      );
      this.linked(linked, `Confirmed. You are now linked to ${linked.companyName}.`);
    });
  }

  protected async askApproval(): Promise<void> {
    const company = this.company();
    if (!company) return;
    await this.run(async () => {
      const linked = await this.api.requestApproval(company.companyCode);
      this.linked(linked, `Request sent. ${linked.companyName} will approve you.`);
    });
  }

  protected async leave(): Promise<void> {
    const link = this.link();
    if (!link) return;
    const question =
      link.status === 'pending'
        ? `Cancel your request to join ${link.companyName}?`
        : `Leave ${link.companyName}? They will no longer see your profile as one of their people.`;
    if (!confirm(question)) return;
    await this.run(async () => {
      await this.api.leave();
      this.link.set(null);
      this.company.set(null);
      this.codeForm.reset();
      this.step.set('code');
      this.notice.set('Done. You are not linked to any company.');
    });
  }

  protected startOver(): void {
    this.failure.set(null);
    this.notice.set(null);
    this.company.set(null);
    this.step.set('code');
  }

  private linked(link: MyEmployerLink, message: string): void {
    this.link.set(link);
    this.step.set('linked');
    this.notice.set(message);
  }

  private async run(action: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.failure.set(null);
    this.notice.set(null);
    try {
      await action();
    } catch (error) {
      this.failure.set(toApiError(error).message);
    } finally {
      this.busy.set(false);
    }
  }
}
