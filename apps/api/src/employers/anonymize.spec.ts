import { anonymousResume, jobSeekerSummary, scrubber } from './anonymize';

const MARIA = {
  first: 'Maria',
  last: 'De la Cruz',
  email: 'maria@example.com',
  phone: '(201) 555-0148',
  phoneCountry: 'US',
  city: 'Newark',
  state: 'NJ',
  linkedin: 'linkedin.com/in/maria',
  github: 'github.com/maria',
  portfolio: 'maria.dev',
  videoLink: 'https://youtu.be/abc',
  pitch: 'Hi, I am Maria',
  title: 'Line Cook',
  years: '6',
  category: 'Restaurant & Food Service',
  positionType: 'Line Cook',
  modes: ['On-site'],
  salaryUnit: 'hour',
  salaryMin: '18',
  salaryMax: '22',
  relocate: true,
  summary:
    'Maria is a line cook. Call 201-555-0148 or maria.cruz@mail.com, see https://maria.dev.',
  jobs: [
    {
      title: 'Line Cook',
      company: 'Harbor Grill',
      place: 'Newark, NJ',
      dates: '2019 - 2025',
      desc: 'Ran the grill for 120 covers a night.',
    },
  ],
  education: [
    {
      school: 'Essex County College',
      degree: 'Culinary Arts',
      place: 'Newark',
      year: '2018',
    },
  ],
  skills: [{ name: 'Grill', level: 'Expert' }],
  showLevels: true,
  achievements: [{ title: 'Employee of the Month', year: '2023', desc: '' }],
  references: [
    { name: 'Tom Lee', role: 'Chef', company: 'Harbor Grill', contact: '555' },
  ],
  showPhoto: true,
  showVideo: true,
  futureField: 'something new',
};

describe('anonymousResume', () => {
  const out = anonymousResume(MARIA);
  const json = JSON.stringify(out);

  it('leaves out every personal detail', () => {
    for (const secret of [
      'maria@example.com',
      '555-0148',
      'Newark',
      'linkedin',
      'github',
      'maria.dev',
      'youtu.be',
      'Tom Lee',
      'Maria',
      'Cruz',
      'something new',
    ]) {
      expect(json).not.toContain(secret);
    }
    expect(out['showPhoto']).toBe(false);
    expect(out['showVideo']).toBe(false);
  });

  it('keeps the work details an employer needs', () => {
    expect(out).toEqual(
      expect.objectContaining({
        title: 'Line Cook',
        years: '6',
        state: 'NJ',
        category: 'Restaurant & Food Service',
        modes: ['On-site'],
        salaryUnit: 'hour',
        salaryMin: '18',
        relocate: true,
      }),
    );
    expect(out['jobs']).toEqual([
      {
        title: 'Line Cook',
        company: 'Harbor Grill',
        dates: '2019 - 2025',
        desc: 'Ran the grill for 120 covers a night.',
      },
    ]);
    expect(out['summary']).toBe(
      '[name hidden] is a line cook. Call [number hidden] or [email hidden], see [link hidden]',
    );
  });

  it('copes with a damaged or empty resume', () => {
    expect(anonymousResume({ jobs: 'x', skills: [null, 3], modes: [1] })).toEqual(
      expect.objectContaining({ jobs: [], skills: [], modes: [], title: '' }),
    );
  });
});

describe('scrubber', () => {
  const hide = scrubber({ first: 'Al', last: 'Smith' });

  it('keeps years and short numbers', () => {
    expect(hide('2019 - 2023, 40 hours, $45,000')).toBe('2019 - 2023, 40 hours, $45,000');
  });

  it('only hides whole-word names', () => {
    expect(hide('Al Smith worked with Alan at Smithfield')).toBe(
      '[name hidden] [name hidden] worked with Alan at Smithfield',
    );
  });
});

describe('jobSeekerSummary', () => {
  it('gives the list row without personal details', () => {
    const row = jobSeekerSummary({
      id: 'r1',
      data: MARIA,
      category: 'Restaurant & Food Service',
      positionType: 'Line Cook',
      updatedAt: new Date('2026-12-01T00:00:00Z'),
    });
    expect(row).toEqual({
      id: 'r1',
      title: 'Line Cook',
      years: '6',
      category: 'Restaurant & Food Service',
      positionType: 'Line Cook',
      state: 'NJ',
      modes: ['On-site'],
      skills: ['Grill'],
      updatedAt: '2026-12-01T00:00:00.000Z',
    });
  });
});
