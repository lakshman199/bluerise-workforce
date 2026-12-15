/** Only web addresses become links; anything else a job seeker typed stays plain text. */
export function safeVideoLink(value: string): string | null {
  const link = value.trim();
  if (/^https?:\/\//i.test(link)) return link;
  if (/^(www\.)?(youtube\.com|youtu\.be|vimeo\.com|loom\.com)\//i.test(link)) {
    return `https://${link}`;
  }
  return null;
}

/** "Dec 15, 2026", or with the time "Dec 15, 2026, 6:30 PM", in the viewer's time zone. */
export function formatDate(iso: string, withTime = false): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {}),
  });
}
