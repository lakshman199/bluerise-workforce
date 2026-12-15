import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { RESUME_PITCH_DETAILS_MAX } from '@bluerise/shared-types';
import { type Subscription } from 'rxjs';

import { toApiError } from '../../../core/api/api-error';
import { ResumePitchService } from '../../../core/api/resume-pitch.service';
import { PITCH_WORDS_PER_MINUTE, type Resume, pitchDetails } from './resume-builder-data';

/** Who wrote the text in the box, shown so the job seeker always knows. */
type PitchSource = 'you' | 'ai' | 'ai-edited';

/**
 * The 90-second pitch: a text box the job seeker can write in, or fill with an AI draft
 * built from sections 1 to 8. AI text is always labelled, and stays editable.
 */
@Component({
  selector: 'br-pitch-box',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pitch-box.html',
  styleUrl: './pitch-box.scss',
})
export class PitchBox {
  private readonly pitches = inject(ResumePitchService);

  readonly resume = input.required<Resume>();
  readonly pitchChange = output<string>();

  protected readonly writing = signal(false);
  protected readonly error = signal('');
  protected readonly source = signal<PitchSource>('you');
  protected readonly aiModel = signal('');

  protected readonly words = computed(
    () => this.resume().pitch.split(/\s+/).filter(Boolean).length,
  );
  protected readonly seconds = computed(() =>
    Math.round((this.words() / PITCH_WORDS_PER_MINUTE) * 60),
  );
  /** The AI needs something to work from: at least a name or title and one more detail. */
  protected readonly hasEnoughDetails = computed(
    () => pitchDetails(this.resume()).split('\n').length >= 3,
  );

  private request: Subscription | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.request?.unsubscribe());
  }

  protected onInput(event: Event): void {
    if (this.source() === 'ai') this.source.set('ai-edited');
    this.pitchChange.emit((event.target as HTMLTextAreaElement).value);
  }

  protected writeWithAi(): void {
    if (this.writing()) return;
    this.error.set('');
    this.writing.set(true);
    this.request = this.pitches
      .write({
        details: pitchDetails(this.resume()).slice(0, RESUME_PITCH_DETAILS_MAX),
        consent: true,
      })
      .subscribe({
        next: (pitch) => {
          this.writing.set(false);
          this.source.set('ai');
          this.aiModel.set(pitch.aiModel);
          this.pitchChange.emit(pitch.script);
        },
        error: (err: unknown) => {
          this.writing.set(false);
          const apiError = toApiError(err);
          // 503: no AI key configured; 0 or 404: the API is not running or not deployed yet.
          const unavailable = [0, 404, 503].includes(apiError.status);
          this.error.set(
            unavailable
              ? 'AI writing is not available right now. You can still write your pitch in the box yourself.'
              : apiError.message,
          );
        },
      });
  }
}
