import QRCode from 'qrcode';

export interface QrCode {
  /** SVG path data for the dark squares, one unit per module. */
  path: string;
  /** Width and height of the whole code in modules, including the quiet zone. */
  size: number;
}

/** Blank modules around the code so phone cameras can find its edges (the standard is 4). */
const QUIET_ZONE = 4;

/**
 * Turns text (the video link) into a QR code drawn as one SVG path, using the maintained
 * `qrcode` package with error correction level M, as the spec asks. Returns null for empty
 * text or text too long to fit in a QR code.
 */
export function makeQrCode(text: string): QrCode | null {
  const value = text.trim();
  if (!value) return null;

  let modules: { size: number; get(row: number, col: number): number };
  try {
    modules = QRCode.create(value, { errorCorrectionLevel: 'M' }).modules;
  } catch {
    return null;
  }

  let path = '';
  for (let row = 0; row < modules.size; row++) {
    for (let col = 0; col < modules.size; col++) {
      if (modules.get(row, col)) {
        path += `M${col + QUIET_ZONE} ${row + QUIET_ZONE}h1v1h-1z`;
      }
    }
  }
  return { path, size: modules.size + QUIET_ZONE * 2 };
}
