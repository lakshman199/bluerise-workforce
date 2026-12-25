import { HttpErrorResponse } from '@angular/common/http';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { EmployerUploadSummary } from '@bluerise/shared-types';

import { EmployerUploadsService } from '../../core/api/employer-uploads.service';
import { ResumeTextExtractor } from '../job-seekers/resume-builder/resume-text-extractor.service';
import { EmployerUploadsPage, pause } from './employer-uploads-page';

const SAVED: EmployerUploadSummary = {
  id: 'u-1',
  fileName: 'maria.pdf',
  name: 'Maria Lopez',
  email: 'maria@example.com',
  phone: '(201) 555-0148',
  title: 'Forklift Operator',
  city: 'Newark',
  uploadedAt: '2026-12-20T10:00:00.000Z',
  invitedAt: null,
  profileComplete: false,
};

function file(name: string): File {
  return new File(['x'], name);
}

function apiError(status: number): HttpErrorResponse {
  return new HttpErrorResponse({ status, error: { statusCode: status, message: 'x' } });
}

describe('EmployerUploadsPage', () => {
  const service = { upload: vi.fn(), list: vi.fn(), get: vi.fn(), remove: vi.fn() };
  const extractor = { extract: vi.fn() };

  async function render() {
    TestBed.configureTestingModule({
      imports: [EmployerUploadsPage],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        { provide: EmployerUploadsService, useValue: service },
        { provide: ResumeTextExtractor, useValue: extractor },
      ],
    });
    const fixture = TestBed.createComponent(EmployerUploadsPage);
    const root = fixture.nativeElement as HTMLElement;
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(root.textContent).not.toContain('Loading resumes');
    });
    return { fixture, root };
  }

  /** Picks files as if chosen in the file dialog. */
  function pick(root: HTMLElement, files: File[]) {
    const input = root.querySelector<HTMLInputElement>('input[type="file"][multiple]')!;
    Object.defineProperty(input, 'files', { value: files, configurable: true });
    input.dispatchEvent(new Event('change'));
  }

  beforeEach(() => {
    for (const fn of [...Object.values(service), extractor.extract]) fn.mockReset();
    service.list.mockResolvedValue({ items: [], total: 0 });
    extractor.extract.mockImplementation(async (f: File) => `text of ${f.name}`);
    vi.spyOn(pause, 'ms').mockResolvedValue(undefined);
  });

  it('reads each PDF or Word file one at a time, skips other files and lists the result', async () => {
    service.upload
      .mockResolvedValueOnce({ ...SAVED, replaced: false, invitedNow: false })
      .mockResolvedValueOnce({
        ...SAVED,
        id: 'u-2',
        name: 'Sam Patel',
        replaced: true,
        invitedNow: false,
      });
    const { fixture, root } = await render();
    service.list.mockResolvedValue({ items: [SAVED], total: 1 });

    pick(root, [file('maria.pdf'), file('notes.txt'), file('sam.docx')]);
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(root.textContent).toContain('Done: 2 of 2 saved.');
    });

    expect(service.upload).toHaveBeenNthCalledWith(1, 'maria.pdf', 'text of maria.pdf');
    expect(service.upload).toHaveBeenNthCalledWith(2, 'sam.docx', 'text of sam.docx');
    expect(root.textContent).toContain('1 file was skipped');
    expect(root.textContent).toContain('Saved Maria Lopez');
    expect(root.textContent).toContain('Updated Sam Patel (same email as before)');
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(root.querySelector('tbody a.admin__name')?.getAttribute('href')).toBe(
        '/employer/uploads/u-1',
      );
    });
  });

  it('says when a file has no text, and retries when the site is busy', async () => {
    extractor.extract.mockResolvedValueOnce(null);
    service.upload
      .mockRejectedValueOnce(apiError(429))
      .mockResolvedValueOnce({ ...SAVED, replaced: false, invitedNow: false });
    const { fixture, root } = await render();

    pick(root, [file('scan.pdf'), file('maria.pdf')]);
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(root.textContent).toContain('Done: 1 of 2 saved, 1 not saved.');
    });
    expect(root.textContent).toContain('It may be a scanned picture of a resume.');
    expect(service.upload).toHaveBeenCalledTimes(2);
  });

  it('stops when resume reading is switched off', async () => {
    service.upload.mockRejectedValue(apiError(503));
    const { fixture, root } = await render();

    pick(root, [file('a.pdf'), file('b.pdf'), file('c.pdf')]);
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(root.textContent).toContain('Done: 0 of 3 saved, 3 not saved.');
    });
    expect(service.upload).toHaveBeenCalledTimes(1);
    expect(root.textContent).toContain('Resume reading is switched off right now.');
  });

  it('deletes a resume after asking', async () => {
    service.list.mockResolvedValue({ items: [SAVED], total: 1 });
    service.remove.mockResolvedValue(undefined);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const { fixture, root } = await render();

    [...root.querySelectorAll('button')]
      .find((b) => b.textContent?.includes('Delete'))!
      .click();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(root.textContent).toContain('No resumes uploaded yet.');
    });
    expect(service.remove).toHaveBeenCalledWith('u-1');
  });
});
