import { RESUME_ALLOWED_EXTENSIONS, RESUME_MAX_BYTES } from '@bluerise/shared-types';

/** What the controller hands the service: the parts of an uploaded file we keep. */
export interface ResumeUpload {
  originalName: string;
  size: number;
  buffer: Buffer;
}

export interface CheckedResume {
  fileName: string;
  contentType: string;
  sizeBytes: number;
  data: Buffer;
}

const PDF = Buffer.from('%PDF-');
const ZIP = Buffer.from([0x50, 0x4b, 0x03, 0x04]); // .docx is a zip container
const OLE = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]); // legacy .doc

const CONTENT_TYPES: Record<(typeof RESUME_ALLOWED_EXTENSIONS)[number], string> = {
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot === -1 ? '' : name.slice(dot).toLowerCase();
}

/** Keeps the name readable for admins while removing path parts and control characters. */
export function safeFileName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? 'resume';
  // eslint-disable-next-line no-control-regex
  const cleaned = base.replace(/[\u0000-\u001f\u007f]/g, '').trim();
  return (cleaned || 'resume').slice(-255);
}

/**
 * Accepts a resume only when both the extension and the file's own first bytes say it is a
 * PDF or Word document. The browser-supplied content type is ignored: it is trivially
 * forged. Returns the problem as a sentence for the person, or the checked file.
 */
export function checkResume(upload: ResumeUpload): CheckedResume | string {
  if (upload.size <= 0 || upload.buffer.length === 0) {
    return 'The resume file is empty.';
  }
  if (upload.size > RESUME_MAX_BYTES || upload.buffer.length > RESUME_MAX_BYTES) {
    return 'The resume file is too large. Use a file under 4 MB.';
  }

  const extension = extensionOf(upload.originalName);
  const head = upload.buffer.subarray(0, 8);
  const looksLike =
    extension === '.pdf'
      ? head.subarray(0, PDF.length).equals(PDF)
      : extension === '.docx'
        ? head.subarray(0, ZIP.length).equals(ZIP)
        : extension === '.doc'
          ? head.equals(OLE)
          : false;

  if (!looksLike) {
    return 'The resume must be a PDF or Word document (.pdf, .doc, or .docx).';
  }

  return {
    fileName: safeFileName(upload.originalName),
    contentType: CONTENT_TYPES[extension as keyof typeof CONTENT_TYPES],
    sizeBytes: upload.buffer.length,
    data: upload.buffer,
  };
}
