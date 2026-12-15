import { provideZonelessChangeDetection } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { FRAME_SIZE, PhotoEditor, type PhotoCrop } from './photo-editor';

describe('PhotoEditor', () => {
  let fixture: ComponentFixture<PhotoEditor>;
  let root: HTMLElement;
  let saved: { image: string; crop: PhotoCrop }[];
  let closed: number;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [PhotoEditor],
      providers: [provideZonelessChangeDetection()],
    });
    fixture = TestBed.createComponent(PhotoEditor);
    fixture.componentRef.setInput('src', 'data:image/png;base64,AAAA');
    root = fixture.nativeElement as HTMLElement;
    saved = [];
    closed = 0;
    fixture.componentInstance.saved.subscribe((v) => saved.push(v));
    fixture.componentInstance.closed.subscribe(() => closed++);
    await fixture.whenStable();
  });

  afterEach(() => vi.restoreAllMocks());

  const stage = () => root.querySelector<HTMLElement>('.pe__stage')!;
  const slider = () => root.querySelector<HTMLInputElement>('#pe-zoom')!;
  const button = (label: string) =>
    [...root.querySelectorAll<HTMLButtonElement>('button')].find(
      (b) => (b.getAttribute('aria-label') ?? b.textContent?.trim()) === label,
    )!;

  /** jsdom does not decode images, so pretend a 480 x 320 photo has loaded. */
  const loadImage = async (w = 480, h = 320) => {
    const img = root.querySelector<HTMLImageElement>('.pe__image')!;
    Object.defineProperty(img, 'naturalWidth', { value: w, configurable: true });
    Object.defineProperty(img, 'naturalHeight', { value: h, configurable: true });
    img.dispatchEvent(new Event('load'));
    await fixture.whenStable();
    return img;
  };

  const key = async (k: string) => {
    stage().dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
    await fixture.whenStable();
  };

  it('is a labelled dialog that starts focused on the photo', () => {
    const dialog = root.querySelector('[role="dialog"]')!;
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(root.querySelector('#pe-title')?.textContent).toContain('Adjust your photo');
    expect(document.activeElement).toBe(stage());
  });

  it('sizes the photo to cover the round frame, and zooms with the buttons and slider', async () => {
    const img = await loadImage();
    // A wide photo is scaled so its height fills the frame.
    expect(img.style.height).toBe(`${FRAME_SIZE}px`);
    expect(button('Zoom out').disabled).toBe(true);

    button('Zoom in').click();
    await fixture.whenStable();
    expect(slider().value).toBe('1.25');
    expect(root.querySelector('.pe__zoom-value')?.textContent).toContain('125%');

    slider().value = '3';
    slider().dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(button('Zoom in').disabled).toBe(true);
  });

  it('moves with the arrow keys but never past the edge of the photo', async () => {
    await loadImage();
    // At zoom 1 the 360 px wide photo can move 60 px each way; it cannot move up or down.
    for (let i = 0; i < 10; i++) await key('ArrowRight');
    await key('ArrowDown');

    button('Save photo').click();
    expect(saved[0].crop).toEqual({ zoom: 1, x: 60, y: 0 });
  });

  it('saves the framed photo as a new image, falling back to the original', async () => {
    await loadImage();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    button('Save photo').click();
    expect(saved[0].image).toBe('data:image/png;base64,AAAA');
  });

  it('Reset goes back to the start, and Cancel or Escape close without saving', async () => {
    await loadImage();
    await key('+');
    await key('ArrowLeft');
    button('Reset').click();
    await fixture.whenStable();
    expect(slider().value).toBe('1');

    button('Cancel').click();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(closed).toBe(2);
    expect(saved).toEqual([]);
  });
});
