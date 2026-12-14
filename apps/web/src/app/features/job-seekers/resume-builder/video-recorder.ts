import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  type ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';

/** The recorder stops on its own at 90 seconds. */
export const MAX_RECORDING_SECONDS = 90;

type RecorderState = 'starting' | 'ready' | 'recording' | 'paused' | 'review' | 'error';

/** Formats browsers can record, best first (Safari records MP4, Chrome and Firefox WebM). */
const RECORDING_TYPES = [
  'video/mp4;codecs=avc1,mp4a',
  'video/mp4',
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm',
];

const TEXT_SIZES = [1, 1.25, 1.5, 1.8];

/**
 * Records the 90-second video with the device camera, entirely in the browser. The pitch
 * scrolls over the camera picture on a see-through panel, so the job seeker can read it
 * while looking at the lens. Nothing is uploaded: the finished recording is handed back to
 * the page as a File, just like an uploaded video.
 */
@Component({
  selector: 'br-video-recorder',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './video-recorder.html',
  styleUrl: './video-recorder.scss',
  host: { '(document:keydown.escape)': 'close()' },
})
export class VideoRecorder {
  /** The pitch to show as a teleprompter. */
  readonly script = input('');
  readonly recorded = output<File>();
  readonly closed = output<void>();

  protected readonly maxSeconds = MAX_RECORDING_SECONDS;
  protected readonly state = signal<RecorderState>('starting');
  protected readonly errorMessage = signal('');
  protected readonly elapsed = signal(0);
  protected readonly reviewUrl = signal('');
  protected readonly textSize = signal(1);
  protected readonly showScript = signal(true);

  protected readonly remaining = computed(() =>
    Math.max(0, MAX_RECORDING_SECONDS - Math.floor(this.elapsed())),
  );
  protected readonly isLive = computed(() =>
    ['ready', 'recording', 'paused'].includes(this.state()),
  );

  private readonly live = viewChild<ElementRef<HTMLVideoElement>>('live');
  private readonly prompter = viewChild<ElementRef<HTMLElement>>('prompter');
  private readonly firstButton = viewChild<ElementRef<HTMLButtonElement>>('firstButton');

  private readonly stream = signal<MediaStream | null>(null);
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private recordedFile: File | null = null;
  private timer: ReturnType<typeof setInterval> | undefined;
  /** Seconds recorded before the current stretch, and when the current stretch began. */
  private banked = 0;
  private stretchStart = 0;

  constructor() {
    afterNextRender(() => {
      this.firstButton()?.nativeElement.focus();
      void this.startCamera();
    });

    // Keep the camera picture attached whenever the live view is on screen.
    effect(() => {
      const video = this.live()?.nativeElement;
      const stream = this.stream();
      if (video && stream && video.srcObject !== stream) {
        video.srcObject = stream;
      }
    });

    // While recording, the teleprompter scrolls at a pace that ends with the 90 seconds.
    effect(() => {
      const panel = this.prompter()?.nativeElement;
      const progress = this.elapsed() / MAX_RECORDING_SECONDS;
      if (panel && this.state() === 'recording') {
        panel.scrollTop = progress * (panel.scrollHeight - panel.clientHeight);
      }
    });

    inject(DestroyRef).onDestroy(() => this.cleanUp());
  }

  // ---- Camera ---------------------------------------------------------------------------

  protected async startCamera(): Promise<void> {
    this.state.set('starting');
    this.errorMessage.set('');
    if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      this.fail(
        'This browser cannot record video. Try Chrome, Edge, Firefox or Safari, or upload a video instead.',
      );
      return;
    }
    try {
      this.stream.set(
        await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: true,
        }),
      );
      this.state.set('ready');
    } catch (error) {
      const name = error instanceof DOMException ? error.name : '';
      this.fail(
        name === 'NotAllowedError'
          ? 'Camera access is blocked. Allow the camera and microphone for this site (look for the camera icon in the address bar), then try again.'
          : name === 'NotFoundError'
            ? 'No camera or microphone was found. Connect one, or upload a video instead.'
            : 'The camera could not start. Close other apps that use it, then try again.',
      );
    }
  }

  // ---- Recording ------------------------------------------------------------------------

  protected start(): void {
    const stream = this.stream();
    if (!stream) return;
    const mimeType = RECORDING_TYPES.find((type) => MediaRecorder.isTypeSupported(type));
    this.recorder = new MediaRecorder(stream, {
      ...(mimeType ? { mimeType } : {}),
      videoBitsPerSecond: 2_500_000,
    });
    this.chunks = [];
    this.recorder.ondataavailable = (event) => {
      if (event.data.size > 0) this.chunks.push(event.data);
    };
    this.recorder.onstop = () => this.finish();
    this.recorder.start(1000);

    this.banked = 0;
    this.elapsed.set(0);
    const panel = this.prompter()?.nativeElement;
    if (panel) panel.scrollTop = 0;
    this.beginStretch();
    this.state.set('recording');
  }

  protected pause(): void {
    if (this.state() !== 'recording' || !this.recorder) return;
    this.recorder.pause();
    this.banked = this.currentElapsed();
    this.stopTimer();
    this.state.set('paused');
  }

  protected resume(): void {
    if (this.state() !== 'paused' || !this.recorder) return;
    this.recorder.resume();
    this.beginStretch();
    this.state.set('recording');
  }

  protected stop(): void {
    if (!this.recorder || this.recorder.state === 'inactive') return;
    this.stopTimer();
    this.recorder.stop();
  }

  protected recordAgain(): void {
    this.releaseReview();
    this.elapsed.set(0);
    if (this.stream()) {
      this.state.set('ready');
    } else {
      void this.startCamera();
    }
  }

  protected useVideo(): void {
    if (!this.recordedFile) return;
    this.recorded.emit(this.recordedFile);
    this.close();
  }

  close(): void {
    this.cleanUp();
    this.closed.emit();
  }

  // ---- Teleprompter ---------------------------------------------------------------------

  protected biggerText(): void {
    const i = TEXT_SIZES.indexOf(this.textSize());
    this.textSize.set(TEXT_SIZES[Math.min(i + 1, TEXT_SIZES.length - 1)]);
  }

  protected smallerText(): void {
    const i = TEXT_SIZES.indexOf(this.textSize());
    this.textSize.set(TEXT_SIZES[Math.max(i - 1, 0)]);
  }

  protected formatTime(totalSeconds: number): string {
    const s = Math.floor(totalSeconds);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  // ---- Internals ------------------------------------------------------------------------

  private finish(): void {
    const type = this.recorder?.mimeType || this.chunks[0]?.type || 'video/webm';
    const blob = new Blob(this.chunks, { type });
    const extension = type.includes('mp4') ? 'mp4' : 'webm';
    this.recordedFile = new File([blob], `bluerise-intro.${extension}`, {
      type: blob.type,
    });
    this.releaseReview();
    this.reviewUrl.set(URL.createObjectURL(blob));
    this.state.set('review');
  }

  private beginStretch(): void {
    this.stretchStart = performance.now();
    this.stopTimer();
    this.timer = setInterval(() => {
      const seconds = this.currentElapsed();
      this.elapsed.set(Math.min(seconds, MAX_RECORDING_SECONDS));
      if (seconds >= MAX_RECORDING_SECONDS) this.stop();
    }, 200);
  }

  private currentElapsed(): number {
    return this.banked + (performance.now() - this.stretchStart) / 1000;
  }

  private stopTimer(): void {
    clearInterval(this.timer);
    this.timer = undefined;
  }

  private fail(message: string): void {
    this.errorMessage.set(message);
    this.state.set('error');
  }

  private releaseReview(): void {
    const url = this.reviewUrl();
    if (url) URL.revokeObjectURL(url);
    this.reviewUrl.set('');
  }

  /** Turns the camera light off and frees memory. */
  private cleanUp(): void {
    this.stopTimer();
    if (this.recorder && this.recorder.state !== 'inactive') {
      this.recorder.onstop = null;
      this.recorder.stop();
    }
    this.recorder = null;
    this.stream()
      ?.getTracks()
      .forEach((track) => track.stop());
    this.stream.set(null);
    this.releaseReview();
  }
}
