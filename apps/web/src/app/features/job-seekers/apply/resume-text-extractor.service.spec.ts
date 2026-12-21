import { strToU8, zipSync } from 'fflate';
import { ResumeTextExtractor } from './resume-text-extractor.service';

// Build small ASCII PDFs with real page, content and cross-reference objects.
function pdf(...streams: string[]) {
  const kids = streams.map((_, i) => 4 + i * 2 + ' 0 R').join(' ');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [' + kids + '] /Count ' + streams.length + ' >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  for (const stream of streams) {
    objects.push(
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 300] /Resources << /Font << /F1 3 0 R >> >> /Contents ' +
        (objects.length + 2) +
        ' 0 R >>',
      '<< /Length ' + stream.length + ' >>\nstream\n' + stream + '\nendstream',
    );
  }
  let data = '%PDF-1.4\n';
  let table = '0000000000 65535 f \n';
  objects.forEach((value, i) => {
    table += String(data.length).padStart(10, '0') + ' 00000 n \n';
    data += i + 1 + ' 0 obj\n' + value + '\nendobj\n';
  });
  const count = objects.length + 1;
  return (
    data +
    'xref\n0 ' +
    count +
    '\n' +
    table +
    'trailer\n<< /Size ' +
    count +
    ' /Root 1 0 R >>\nstartxref\n' +
    data.length +
    '\n%%EOF'
  );
}

describe('ResumeTextExtractor', () => {
  const service = new ResumeTextExtractor();
  function extract(data: string | Uint8Array, name = 'sample.pdf') {
    const bytes = typeof data === 'string' ? strToU8(data) : data;
    const file = new File([new Uint8Array(bytes)], name);
    // Some DOM test environments lack Blob.arrayBuffer().
    if (!file.arrayBuffer) file.arrayBuffer = async () => new Uint8Array(bytes).buffer;
    return service.extract(file, new AbortController().signal);
  }

  it('reads text from a PDF in page order', async () => {
    const data = pdf(
      'BT /F1 12 Tf 20 200 Td (First page) Tj ET',
      'BT /F1 12 Tf 20 200 Td (Second page) Tj ET',
    );
    expect(await extract(data)).toBe('First page\nSecond page');
  });

  it('reads Word runs and paragraphs without including other archive entries', async () => {
    const data = zipSync({
      'word/document.xml': strToU8(
        '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Work</w:t></w:r><w:r><w:t> history</w:t></w:r></w:p><w:p><w:r><w:t>Skills</w:t></w:r></w:p></w:body></w:document>',
      ),
      'word/comments.xml': strToU8('Ignored'),
    });
    expect(await extract(data, 'sample.DOCX')).toBe('Work history\nSkills');
  });

  it('falls back when a PDF requires a password', async () => {
    const key = '00'.repeat(32);
    const dictionary =
      '/Encrypt << /Filter /Standard /V 1 /R 2 /O <' +
      key +
      '> /U <' +
      key +
      '> /P -4 >> /ID [<0123> <0123>]';
    const encrypted = pdf('BT /F1 12 Tf (Protected) Tj ET').replace(
      '/Root 1 0 R',
      '/Root 1 0 R ' + dictionary,
    );
    expect(await extract(encrypted)).toBeNull();
  });

  it('falls back for blank and image-only PDFs', async () => {
    expect(await extract(pdf(' '))).toBeNull();
    expect(await extract(pdf('q BI /W 1 /H 1 /BPC 8 /CS /G ID x EI Q'))).toBeNull();
  });

  it('falls back for corrupted documents and legacy Word files', async () => {
    expect(await extract('%PDF-1.4 broken')).toBeNull();
    expect(await extract('PK broken', 'bad.docx')).toBeNull();
    expect(
      await extract(zipSync({ 'word/document.xml': strToU8('<broken>') }), 'bad.docx'),
    ).toBeNull();
    expect(await extract('legacy', 'file.doc')).toBeNull();
  });
});
