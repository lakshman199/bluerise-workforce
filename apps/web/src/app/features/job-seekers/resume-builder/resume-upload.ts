import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { RESUME_ALLOWED_EXTENSIONS, RESUME_MAX_BYTES } from '@bluerise/shared-types';

@Component({
  selector: 'br-resume-upload',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './resume-upload.html',
  styleUrl: './resume-upload.scss',
})
export class ResumeUpload {
  readonly name = input.required<string>();
  readonly status = input.required<string>();
  readonly disabled = input(false);
  readonly selected = output<File | null>();
  readonly skip = output<void>();
  protected readonly accept = RESUME_ALLOWED_EXTENSIONS.join(',');
  protected readonly mb = RESUME_MAX_BYTES / 1024 / 1024;
  protected readonly dragging = signal(false);
  protected drop(event: DragEvent) {
    event.preventDefault();
    this.dragging.set(false);
    const file = event.dataTransfer?.files[0];
    if (file && !this.disabled()) this.selected.emit(file);
  }
}
