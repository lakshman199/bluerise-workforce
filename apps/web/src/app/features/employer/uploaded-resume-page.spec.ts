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
  const employer = { get: vi.fn(), photo: vi.fn() };
  const admin = { upload: vi.fn(), photo: vi.fn() };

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
    employer.photo.mockReset();
    admin.upload.mockReset();
    admin.photo.mockReset();
    URL.createObjectURL = vi.fn(() => 'blob:photo');
    URL.revokeObjectURL = vi.fn();
  });

  const UPLOAD = {
    id: 'u-1',
    fileName: 'maria.pdf',
    text: TEXT,
    parsed: PARSED,
    uploadedAt: '2026-12-20T10:00:00.000Z',
  };
  const PROFILE = {
    resumeId: 'r-9',
    resume: { first: 'Maria', last: 'Lopez-Reyes', videoLink: 'https://youtu.be/abc' },
    updatedAt: '2026-12-22T10:00:00.000Z',
    hasPhoto: true,
  };

  it('says when the person was invited', async () => {
    employer.get.mockResolvedValue({
      ...UPLOAD,
      invitedAt: '2026-12-20T10:00:05.000Z',
      profile: null,
    });
    const root = await render(false);
    expect(root.textContent).toContain('Invited to finish their BlueRise profile');
  });

  it('shows the person’s own BlueRise resume, photo and video once they saved it', async () => {
    employer.get.mockResolvedValue({ ...UPLOAD, invitedAt: null, profile: PROFILE });
    employer.photo.mockResolvedValue(new Blob(['jpg']));
    const root = await render(false);

    expect(root.querySelector('h1')?.textContent).toContain('Maria Lopez-Reyes');
    expect(root.textContent).toContain('BlueRise profile completed');
    expect(employer.photo).toHaveBeenCalledWith('u-1');
    await vi.waitFor(() =>
      expect(root.querySelector('a[href="https://youtu.be/abc"]')).not.toBeNull(),
    );
  });

  it('loads the photo for admins through the saved resume', async () => {
    admin.upload.mockResolvedValue({
      ...UPLOAD,
      invitedAt: null,
      profile: PROFILE,
      company: 'Acme Logistics',
    });
    admin.photo.mockResolvedValue(new Blob(['jpg']));
    await render(true);
    expect(admin.photo).toHaveBeenCalledWith('r-9');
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
