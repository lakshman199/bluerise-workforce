import {
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  afterNextRender,
  computed,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';

/** How the photo sits in the round frame: zoom (1 = just fills it) and offset in pixels. */
export interface PhotoCrop {
  zoom: number;
  x: number;
  y: number;
}

export const NO_CROP: PhotoCrop = { zoom: 1, x: 0, y: 0 };

/** Size of the on-screen frame and of the saved square image, in pixels. */
export const FRAME_SIZE = 240;
export const OUTPUT_SIZE = 480;
export const MIN_ZOOM = 1;
export const MAX_ZOOM = 3;
const ZOOM_STEP = 0.25;
const NUDGE = 10;

/**
 * Lets the job seeker zoom and move their photo inside the round frame used on the
 * resume. Works with mouse, touch (drag) and keyboard (arrow keys, zoom buttons). The
 * result is drawn onto a canvas and handed back as a square JPEG; the original upload is
 * kept by the page, so the photo can be edited again without losing quality.
 */
@Component({
  selector: 'br-photo-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './photo-editor.html',
  styleUrl: './photo-editor.scss',
  host: { '(document:keydown.escape)': 'cancel()' },
})
export class PhotoEditor {
  /** The original uploaded photo, as a data URL. */
  readonly src = input.required<string>();
  /** Where the photo sat last time, so editing again starts from there. */
  readonly start = input<PhotoCrop>(NO_CROP);
  readonly saved = output<{ image: string; crop: PhotoCrop }>();
  readonly closed = output<void>();

  protected readonly frame = FRAME_SIZE;
  protected readonly minZoom = MIN_ZOOM;
  protected readonly maxZoom = MAX_ZOOM;

  protected readonly zoom = signal(1);
  protected readonly x = signal(0);
  protected readonly y = signal(0);
  private readonly natural = signal<{ w: number; h: number } | null>(null);

  private readonly image = viewChild<ElementRef<HTMLImageElement>>('image');
  private readonly firstControl = viewChild<ElementRef<HTMLElement>>('firstControl');

  /** Scale at zoom 1: the photo just covers the frame, like object-fit: cover. */
  private readonly baseScale = computed(() => {
    const n = this.natural();
    return n ? Math.max(FRAME_SIZE / n.w, FRAME_SIZE / n.h) : 1;
  });

  protected readonly imageStyle = computed(() => {
    const n = this.natural();
    if (!n) return {};
    const s = this.baseScale() * this.zoom();
    return {
      width: `${n.w * s}px`,
      height: `${n.h * s}px`,
      transform: `translate(calc(-50% + ${this.x()}px), calc(-50% + ${this.y()}px))`,
    };
  });

  protected readonly zoomPercent = computed(() => Math.round(this.zoom() * 100));

  private drag: {
    pointer: number;
    startX: number;
    startY: number;
    x: number;
    y: number;
  } | null = null;

  constructor() {
    afterNextRender(() => {
      const s = this.start();
      this.zoom.set(s.zoom);
      this.x.set(s.x);
      this.y.set(s.y);
      this.firstControl()?.nativeElement.focus();
    });
  }

  protected onLoad(): void {
    const img = this.image()?.nativeElement;
    if (!img?.naturalWidth || !img.naturalHeight) return;
    this.natural.set({ w: img.naturalWidth, h: img.naturalHeight });
    this.moveTo(this.x(), this.y());
  }

  // ---- Zoom -----------------------------------------------------------------------------

  protected onZoomInput(event: Event): void {
    this.setZoom(Number((event.target as HTMLInputElement).value));
  }

  protected zoomBy(step: 1 | -1): void {
    this.setZoom(this.zoom() + step * ZOOM_STEP);
  }

  private setZoom(value: number): void {
    this.zoom.set(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value)));
    this.moveTo(this.x(), this.y());
  }

  protected reset(): void {
    this.zoom.set(1);
    this.moveTo(0, 0);
  }

  // ---- Move -----------------------------------------------------------------------------

  /** Keeps the photo covering the whole frame, so no empty corners show. */
  private moveTo(x: number, y: number): void {
    const n = this.natural();
    if (!n) {
      this.x.set(x);
      this.y.set(y);
      return;
    }
    const s = this.baseScale() * this.zoom();
    const maxX = Math.max(0, (n.w * s - FRAME_SIZE) / 2);
    const maxY = Math.max(0, (n.h * s - FRAME_SIZE) / 2);
    this.x.set(Math.round(Math.min(maxX, Math.max(-maxX, x))));
    this.y.set(Math.round(Math.min(maxY, Math.max(-maxY, y))));
  }

  protected onPointerDown(event: PointerEvent): void {
    (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
    this.drag = {
      pointer: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      x: this.x(),
      y: this.y(),
    };
  }

  protected onPointerMove(event: PointerEvent): void {
    const d = this.drag;
    if (!d || d.pointer !== event.pointerId) return;
    this.moveTo(d.x + event.clientX - d.startX, d.y + event.clientY - d.startY);
  }

  protected onPointerUp(): void {
    this.drag = null;
  }

  protected onKey(event: KeyboardEvent): void {
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-NUDGE, 0],
      ArrowRight: [NUDGE, 0],
      ArrowUp: [0, -NUDGE],
      ArrowDown: [0, NUDGE],
    };
    const move = moves[event.key];
    if (move) {
      event.preventDefault();
      this.moveTo(this.x() + move[0], this.y() + move[1]);
    } else if (event.key === '+' || event.key === '=') {
      event.preventDefault();
      this.zoomBy(1);
    } else if (event.key === '-') {
      event.preventDefault();
      this.zoomBy(-1);
    }
  }

  // ---- Finish ---------------------------------------------------------------------------

  protected save(): void {
    const crop = { zoom: this.zoom(), x: this.x(), y: this.y() };
    this.saved.emit({ image: this.render() ?? this.src(), crop });
  }

  protected cancel(): void {
    this.closed.emit();
  }

  /** Draws exactly what the frame shows onto a square canvas. Null if that is not possible. */
  private render(): string | null {
    const img = this.image()?.nativeElement;
    const n = this.natural();
    if (!img || !n) return null;
    const canvas = document.createElement('canvas');
    canvas.width = OUTPUT_SIZE;
    canvas.height = OUTPUT_SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const k = OUTPUT_SIZE / FRAME_SIZE;
    const s = this.baseScale() * this.zoom() * k;
    // JPEG has no transparency, so see-through PNG areas become white, not black.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
    ctx.drawImage(
      img,
      OUTPUT_SIZE / 2 + this.x() * k - (n.w * s) / 2,
      OUTPUT_SIZE / 2 + this.y() * k - (n.h * s) / 2,
      n.w * s,
      n.h * s,
    );
    try {
      return canvas.toDataURL('image/jpeg', 0.9);
    } catch {
      return null;
    }
  }
}
