/**
 * US states (plus DC) for the resume builder's State dropdown and the admin map. The code
 * is what gets saved; the name is what people see.
 */
export const US_STATES = [
  { code: 'AL', name: 'Alabama' },
  { code: 'AK', name: 'Alaska' },
  { code: 'AZ', name: 'Arizona' },
  { code: 'AR', name: 'Arkansas' },
  { code: 'CA', name: 'California' },
  { code: 'CO', name: 'Colorado' },
  { code: 'CT', name: 'Connecticut' },
  { code: 'DE', name: 'Delaware' },
  { code: 'DC', name: 'District of Columbia' },
  { code: 'FL', name: 'Florida' },
  { code: 'GA', name: 'Georgia' },
  { code: 'HI', name: 'Hawaii' },
  { code: 'ID', name: 'Idaho' },
  { code: 'IL', name: 'Illinois' },
  { code: 'IN', name: 'Indiana' },
  { code: 'IA', name: 'Iowa' },
  { code: 'KS', name: 'Kansas' },
  { code: 'KY', name: 'Kentucky' },
  { code: 'LA', name: 'Louisiana' },
  { code: 'ME', name: 'Maine' },
  { code: 'MD', name: 'Maryland' },
  { code: 'MA', name: 'Massachusetts' },
  { code: 'MI', name: 'Michigan' },
  { code: 'MN', name: 'Minnesota' },
  { code: 'MS', name: 'Mississippi' },
  { code: 'MO', name: 'Missouri' },
  { code: 'MT', name: 'Montana' },
  { code: 'NE', name: 'Nebraska' },
  { code: 'NV', name: 'Nevada' },
  { code: 'NH', name: 'New Hampshire' },
  { code: 'NJ', name: 'New Jersey' },
  { code: 'NM', name: 'New Mexico' },
  { code: 'NY', name: 'New York' },
  { code: 'NC', name: 'North Carolina' },
  { code: 'ND', name: 'North Dakota' },
  { code: 'OH', name: 'Ohio' },
  { code: 'OK', name: 'Oklahoma' },
  { code: 'OR', name: 'Oregon' },
  { code: 'PA', name: 'Pennsylvania' },
  { code: 'RI', name: 'Rhode Island' },
  { code: 'SC', name: 'South Carolina' },
  { code: 'SD', name: 'South Dakota' },
  { code: 'TN', name: 'Tennessee' },
  { code: 'TX', name: 'Texas' },
  { code: 'UT', name: 'Utah' },
  { code: 'VT', name: 'Vermont' },
  { code: 'VA', name: 'Virginia' },
  { code: 'WA', name: 'Washington' },
  { code: 'WV', name: 'West Virginia' },
  { code: 'WI', name: 'Wisconsin' },
  { code: 'WY', name: 'Wyoming' },
] as const;

export type UsStateCode = (typeof US_STATES)[number]['code'];

/**
 * Saved as the state, before Country was asked, when the job seeker lived outside the
 * United States. Only read from older saved resumes now.
 */
export const OUTSIDE_US = 'OUTSIDE_US';

/** "NJ" → "New Jersey"; anything else → ''. */
export function usStateName(code: string): string {
  return US_STATES.find((s) => s.code === code)?.name ?? '';
}

/**
 * Splits an older free-text location such as "Jersey City, NJ" or "Austin Texas 78701"
 * into a city and a state code. When no state is recognized, the whole text stays the city
 * and the state is '' so the person can pick it.
 */
export function splitUsLocation(text: string): { city: string; state: string } {
  const clean = text.trim().replace(/\s+/g, ' ');
  const comma = clean.lastIndexOf(',');
  if (comma > 0) {
    const state = findState(clean.slice(comma + 1));
    if (state) return { city: clean.slice(0, comma).trim(), state };
  }
  // No comma: the state is the last one, two or three words ("New Hampshire").
  const words = clean.replace(/\s\d{5}(-\d{4})?$/, '').split(' ');
  for (let n = Math.min(3, words.length - 1); n >= 1; n--) {
    const state = findState(words.slice(-n).join(' '));
    if (state) return { city: words.slice(0, -n).join(' ').replace(/,$/, ''), state };
  }
  return { city: clean, state: '' };
}

/** "nj", "N.J.", "New Jersey", "New Jersey 07302" → "NJ"; anything else → ''. */
function findState(text: string): string {
  const t = text
    .replace(/\d{5}(-\d{4})?/, '')
    .replace(/\./g, '')
    .trim()
    .toLowerCase();
  if (!t) return '';
  return (
    US_STATES.find((s) => s.code.toLowerCase() === t || s.name.toLowerCase() === t)
      ?.code ?? ''
  );
}

/**
 * The US state a saved resume belongs to: its State answer, or for resumes saved before
 * State was asked, the state found in the old Location text. null when there is none or
 * the resume is from another country.
 */
export function resumeStateCode(data: Record<string, unknown>): string | null {
  const country = data['country'];
  if (typeof country === 'string' && country && country !== 'US') return null;
  const state = data['state'];
  if (typeof state === 'string' && usStateName(state)) return state;
  if (state === OUTSIDE_US) return null;
  const location = data['location'];
  if (typeof location === 'string') return splitUsLocation(location).state || null;
  return null;
}
