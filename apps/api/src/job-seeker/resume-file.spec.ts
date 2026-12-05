import { checkResume, safeFileName } from './resume-file';

const pdf = Buffer.concat([Buffer.from('%PDF-1.4'), Buffer.alloc(64)]);
const docx = Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.alloc(64)]);
const doc = Buffer.concat([
  Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]),
  Buffer.alloc(64),
]);

const upload = (originalName: string, buffer: Buffer) => ({
  originalName,
  buffer,
  size: buffer.length,
});

describe('checkResume', () => {
  it('accepts PDF, DOCX and DOC files whose bytes match the extension', () => {
    expect(checkResume(upload('cv.pdf', pdf))).toEqual(
      expect.objectContaining({ contentType: 'application/pdf', sizeBytes: pdf.length }),
    );
    expect(checkResume(upload('cv.DOCX', docx))).toEqual(
      expect.objectContaining({
        contentType:
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      }),
    );
    expect(checkResume(upload('cv.doc', doc))).toEqual(
      expect.objectContaining({ contentType: 'application/msword' }),
    );
  });

  it('rejects mismatched, unsupported, empty, and oversized files', () => {
    expect(typeof checkResume(upload('cv.pdf', docx))).toBe('string');
    expect(typeof checkResume(upload('cv.exe', pdf))).toBe('string');
    expect(typeof checkResume(upload('photo.jpg', pdf))).toBe('string');
    expect(checkResume(upload('cv.pdf', Buffer.alloc(0)))).toBe(
      'The resume file is empty.',
    );
    const big = Buffer.concat([Buffer.from('%PDF-'), Buffer.alloc(4 * 1024 * 1024)]);
    expect(checkResume(upload('cv.pdf', big))).toContain('too large');
  });
});

describe('safeFileName', () => {
  it('drops directories and control characters', () => {
    expect(safeFileName('../../etc/passwd.pdf')).toBe('passwd.pdf');
    expect(safeFileName('C:\\Users\\me\\My CV.pdf')).toBe('My CV.pdf');
    expect(safeFileName('a\u0000b.pdf')).toBe('ab.pdf');
    expect(safeFileName('')).toBe('resume');
  });
});
