import { Injectable } from '@angular/core';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs' with {
  loader: 'file',
};

@Injectable({ providedIn: 'root' })
export class ResumeTextExtractor {
  async extract(file: File, signal: AbortSignal): Promise<string | null> {
    const name = file.name.toLowerCase();
    if (!name.endsWith('.pdf') && !name.endsWith('.docx')) return null;
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      signal.throwIfAborted();
      const text = name.endsWith('.pdf')
        ? await readPdf(bytes, signal)
        : await readDocx(bytes, signal);
      return text.trim() || null;
    } catch {
      // Unreadable files remain available for manual submission.
      return null;
    }
  }
}

async function readPdf(bytes: Uint8Array, signal: AbortSignal): Promise<string> {
  const pdf = await import('pdfjs-dist/legacy/build/pdf.mjs');
  signal.throwIfAborted();
  if (!pdf.GlobalWorkerOptions.workerSrc) {
    pdf.GlobalWorkerOptions.workerSrc = workerUrl;
  }
  const task = pdf.getDocument({ data: bytes, stopAtErrors: true, verbosity: 0 });
  const cancel = () => void task.destroy().catch(() => undefined);
  signal.addEventListener('abort', cancel, { once: true });
  const timeout = setTimeout(cancel, 30000);
  try {
    const document = await task.promise;
    const pages: string[] = [];
    for (let i = 1; i <= document.numPages; i++) {
      signal.throwIfAborted();
      const page = await document.getPage(i);
      const content = await page.getTextContent();
      pages.push(
        content.items
          .map((item) => ('str' in item ? item.str + (item.hasEOL ? '\n' : ' ') : ''))
          .join('')
          .trim(),
      );
      page.cleanup();
    }
    return pages.join('\n');
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener('abort', cancel);
    await task.destroy();
  }
}

async function readDocx(bytes: Uint8Array, signal: AbortSignal): Promise<string> {
  const { unzipSync } = await import('fflate');
  signal.throwIfAborted();
  const path = 'word/document.xml';
  const files = unzipSync(bytes, {
    filter: (entry) => entry.name === path && entry.originalSize <= 8 * 1024 * 1024,
  });
  if (!files[path]) return '';
  const xml = new TextDecoder('utf-8', { fatal: true }).decode(files[path]);
  if (xml.includes('<!DOCTYPE')) return '';
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const root = doc.documentElement;
  const ns = root.namespaceURI;
  if (
    root.localName !== 'document' ||
    !ns ||
    ![
      'http://schemas.openxmlformats.org/wordprocessingml/2006/main',
      'http://purl.oclc.org/ooxml/wordprocessingml/main',
    ].includes(ns)
  )
    return '';

  const parts: string[] = [];
  for (const node of root.getElementsByTagNameNS(ns, '*')) {
    switch (node.localName) {
      case 't':
        parts.push(node.textContent ?? '');
        break;
      case 'p':
      case 'br':
        parts.push('\n');
        break;
      case 'tab':
        parts.push('\t');
        break;
    }
  }
  return parts.join('');
}
