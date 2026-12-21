import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import type { ParsedResume } from '@bluerise/shared-types';

import { AdminResumeService } from '../../core/api/admin-resume.service';
import { EmployerUploadsService } from '../../core/api/employer-uploads.service';
import { UploadedResumePage } from './uploaded-resume-page';

const TEXT = 'Maria Lopez\nmaria@example.com\nForklift Operator';
const PARSED: Partial<ParsedResume> = {
  firstName: 'Maria',
  lastName: 'Lopez',
  email: 'maria@example.com',
};

describe('UploadedResumePage', () => {
  const employer = { get: vi.fn() };
  const admin = { upload: vi.fn() };

  async function render(forAdmin: boolean) {
    TestBed.configureTestingModule({
      imports: [UploadedResumePage],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        { provide: EmployerUploadsService, useValue: employer },
        { provide: AdminResumeService, useValue: admin },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: new Map([['id', 'u-1']]),
              data: forAdmin ? { admin: true } : {},
            },
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(UploadedResumePage);
    const root = fixture.nativeElement as HTMLElement;
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(root.textContent).not.toContain('Loading resume');
    });
    return root;
  }

  beforeEach(() => {
    employer.get.mockReset();
    admin.upload.mockReset();
  });

  it('shows an employer their uploaded resume without photo or video', async () => {
    employer.get.mockResolvedValue({
      id: 'u-1',
      fileName: 'maria.pdf',
      text: TEXT,
      parsed: PARSED,
      uploadedAt: '2026-12-20T10:00:00.000Z',
    });
    const root = await render(false);

    expect(employer.get).toHaveBeenCalledWith('u-1');
    expect(root.querySelector('h1')?.textContent).toContain('Maria Lopez');
    expect(root.textContent).toContain('From maria.pdf');
    expect(root.querySelector('a[href="mailto:maria@example.com"]')).not.toBeNull();
    expect(root.querySelector('br-resume-preview .preview__photo')).toBeNull();
    expect(root.querySelector('br-resume-preview .preview__video')).toBeNull();
    expect(root.querySelector('a[href="/employer"]')).not.toBeNull();
  });

  it('shows admins the company that uploaded it', async () => {
    admin.upload.mockResolvedValue({
      id: 'u-1',
      fileName: 'maria.pdf',
      text: TEXT,
      parsed: PARSED,
      uploadedAt: '2026-12-20T10:00:00.000Z',
      company: 'Acme Logistics',
    });
    const root = await render(true);

    expect(admin.upload).toHaveBeenCalledWith('u-1');
    expect(root.textContent).toContain('Uploaded by Acme Logistics');
    expect(root.querySelector('a[href="/admin/uploads"]')).not.toBeNull();
  });

  it('says so when the resume cannot be loaded', async () => {
    employer.get.mockRejectedValue(new Error('gone'));
    const root = await render(false);
    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      'This resume could not be loaded.',
    );
  });
});
