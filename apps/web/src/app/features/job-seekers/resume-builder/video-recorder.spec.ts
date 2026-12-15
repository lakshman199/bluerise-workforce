import { provideZonelessChangeDetection } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { VideoRecorder } from './video-recorder';

/** A stand-in for the browser's MediaRecorder: no camera or codec needed. */
class FakeMediaRecorder {
  static isTypeSupported = (type: string) => type === 'video/webm';
  static last: FakeMediaRecorder | undefined;
  state: 'inactive' | 'recording' | 'paused' = 'inactive';
  mimeType = 'video/webm';
  ondataavailable: ((e: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  constructor() {
    FakeMediaRecorder.last = this;
  }
  start() {
    this.state = 'recording';
  }
  pause() {
    this.state = 'paused';
  }
  resume() {
    this.state = 'recording';
  }
  stop() {
    this.state = 'inactive';
    this.ondataavailable?.({ data: new Blob(['video'], { type: 'video/webm' }) });
    this.onstop?.();
  }
}

describe('VideoRecorder', () => {
  let fixture: ComponentFixture<VideoRecorder>;
  let root: HTMLElement;
  let stopTrack: ReturnType<typeof vi.fn>;
  let files: File[];
  let closed: number;

  const button = (label: string) =>
    [...root.querySelectorAll<HTMLButtonElement>('button')].find(
      (b) => b.textContent?.trim() === label,
    );

  async function render(getUserMedia: () => Promise<unknown>) {
    stopTrack = vi.fn();
    vi.stubGlobal('MediaRecorder', FakeMediaRecorder);
    Object.defineProperty(navigator, 'mediaDevices', {
      value: { getUserMedia: vi.fn(getUserMedia) },
      configurable: true,
    });
    Object.assign(URL, {
      createObjectURL: vi.fn(() => 'blob:rec'),
      revokeObjectURL: vi.fn(),
    });

    TestBed.configureTestingModule({
      imports: [VideoRecorder],
      providers: [provideZonelessChangeDetection()],
    });
    fixture = TestBed.createComponent(VideoRecorder);
    fixture.componentRef.setInput('script', 'Hi, I am Daniel.');
    files = [];
    closed = 0;
    fixture.componentInstance.recorded.subscribe((f) => files.push(f));
    fixture.componentInstance.closed.subscribe(() => closed++);
    root = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
    await vi.waitFor(async () => {
      await fixture.whenStable();
      expect(root.textContent).not.toContain('Starting the camera');
    });
  }

  const camera = () =>
    Promise.resolve({ getTracks: () => [{ stop: stopTrack }, { stop: stopTrack }] });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('is a labelled dialog that shows the pitch over the camera', async () => {
    await render(camera);

    const dialog = root.querySelector('[role="dialog"]')!;
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.getAttribute('aria-labelledby')).toBe('rec-title');
    expect(root.querySelector('.rec__prompter')?.textContent).toContain(
      'Hi, I am Daniel.',
    );
    expect(button('Start recording')).toBeDefined();
  });

  it('records, pauses, resumes, stops, and hands back the video for review', async () => {
    await render(camera);

    button('Start recording')!.click();
    await fixture.whenStable();
    expect(FakeMediaRecorder.last?.state).toBe('recording');
    expect(root.querySelector('.rec__clock')?.textContent).toContain('Recording');

    button('Pause')!.click();
    await fixture.whenStable();
    expect(FakeMediaRecorder.last?.state).toBe('paused');
    expect(root.querySelector('.rec__clock')?.textContent).toContain('Paused');

    button('Resume')!.click();
    await fixture.whenStable();
    button('Stop')!.click();
    await fixture.whenStable();

    expect(
      root.querySelector('video[aria-label="Your recording"]')?.getAttribute('src'),
    ).toBe('blob:rec');
    button('Use this video')!.click();
    await fixture.whenStable();

    expect(files).toHaveLength(1);
    expect(files[0].name).toBe('bluerise-intro.webm');
    expect(closed).toBe(1);
    expect(stopTrack).toHaveBeenCalledTimes(2); // camera and microphone turned off
  });

  it('lets you record again after reviewing', async () => {
    await render(camera);
    button('Start recording')!.click();
    await fixture.whenStable();
    button('Stop')!.click();
    await fixture.whenStable();
    button('Record again')!.click();
    await fixture.whenStable();

    expect(button('Start recording')).toBeDefined();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:rec');
  });

  it('explains how to fix a blocked camera', async () => {
    await render(() => Promise.reject(new DOMException('denied', 'NotAllowedError')));

    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      'Camera access is blocked',
    );
    expect(button('Try again')).toBeDefined();
  });

  it('closes with Escape and turns the camera off', async () => {
    await render(camera);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await fixture.whenStable();

    expect(closed).toBe(1);
    expect(stopTrack).toHaveBeenCalled();
  });
});
