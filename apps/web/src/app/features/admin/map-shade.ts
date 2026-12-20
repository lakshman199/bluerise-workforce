/** Shade 0 (no resumes) to 4 (the most), relative to the place with the most. */
export function shade(count: number, max: number): number {
  if (!count || !max) return 0;
  return Math.max(1, Math.ceil((count / max) * 4));
}
