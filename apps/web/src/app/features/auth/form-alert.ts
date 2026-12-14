import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** A whole-form message: an error from Supabase, or a confirmation such as "Code sent". */
@Component({
  selector: 'br-form-alert',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="br-alert"
      [class.br-alert--danger]="tone() === 'danger'"
      [class.br-alert--success]="tone() === 'success'"
      [attr.role]="tone() === 'danger' ? 'alert' : 'status'"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        aria-hidden="true"
      >
        @if (tone() === 'danger') {
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v6M12 16h.01" stroke-linecap="round" />
        } @else {
          <path d="m20 6-11 11-5-5" stroke-linecap="round" stroke-linejoin="round" />
        }
      </svg>
      <div>
        <p class="br-alert__body">{{ message() }}</p>
        <ng-content />
      </div>
    </div>
  `,
})
export class FormAlert {
  readonly tone = input<'danger' | 'success'>('danger');
  readonly message = input.required<string>();
}
