import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** The design system's inline error line, so each auth form does not repeat its markup. */
@Component({
  selector: 'br-field-error',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
  template: `
    <p [id]="errorId()" class="br-error-text" role="alert">
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v6M12 16h.01" stroke-linecap="round" />
      </svg>
      {{ message() }}
    </p>
  `,
})
export class FieldError {
  readonly errorId = input.required<string>();
  readonly message = input.required<string>();
}
