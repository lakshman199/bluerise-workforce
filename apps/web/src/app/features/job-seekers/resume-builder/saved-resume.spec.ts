import { blankResume, sampleResume } from './resume-builder-data';
import { resumeFromSaved } from './saved-resume';

describe('resumeFromSaved', () => {
  it('gives back a saved resume unchanged', () => {
    const resume = sampleResume();
    const roundTrip = resumeFromSaved(JSON.parse(JSON.stringify(resume)));
    expect(roundTrip).toEqual({
      ...resume,
      // Item IDs are renumbered from 1; everything else is kept.
      jobs: resume.jobs.map((j, i) => ({ ...j, id: i + 1 })),
      education: resume.education.map((e, i) => ({ ...e, id: i + 1 })),
      achievements: resume.achievements.map((a, i) => ({ ...a, id: i + 1 })),
      references: resume.references.map((r, i) => ({ ...r, id: i + 1 })),
    });
  });

  it('falls back to blank values for anything missing or of the wrong type', () => {
    expect(resumeFromSaved(null)).toEqual(blankResume());
    const r = resumeFromSaved({
      first: 42,
      relocate: 'yes',
      salaryUnit: 'week',
      modes: ['Full Time', 'Moon shifts', 7],
      skills: [{ name: 'Forklift', level: 'Wizard' }, { level: 'Expert' }, 'oops'],
      jobs: [{ title: 'Picker', company: 5 }],
      unknownField: 'ignored',
    });
    expect(r.first).toBe('');
    expect(r.relocate).toBe(false);
    expect(r.salaryUnit).toBe('year');
    expect(r.modes).toEqual(['Full Time']);
    expect(r.skills).toEqual([{ name: 'Forklift', level: 'Intermediate' }]);
    expect(r.jobs).toEqual([
      { id: 1, title: 'Picker', company: '', place: '', dates: '', desc: '' },
    ]);
    expect('unknownField' in r).toBe(false);
  });

  it('splits an older one-box location into city and state', () => {
    const cases: [string, string, string][] = [
      ['Jersey City, NJ', 'Jersey City', 'NJ'],
      ['Austin, Texas 78701', 'Austin', 'TX'],
      ['Concord New Hampshire', 'Concord', 'NH'],
      ['newark nj', 'newark', 'NJ'],
      ['Washington, D.C.', 'Washington', 'DC'],
      ['Toronto, Canada', 'Toronto, Canada', ''],
    ];
    for (const [location, city, state] of cases) {
      const r = resumeFromSaved({ location });
      expect([r.city, r.state]).toEqual([city, state]);
    }
  });

  it('keeps a saved city and state, and drops a state that is not on the list', () => {
    expect(resumeFromSaved({ country: 'US', city: 'Newark', state: 'NJ' }).state).toBe(
      'NJ',
    );
    const r = resumeFromSaved({
      city: 'Newark',
      state: 'Jersey',
      location: 'Newark, NJ',
    });
    expect([r.city, r.state]).toEqual(['Newark', '']);
  });

  it('keeps the country, and works it out for resumes saved before Country was asked', () => {
    const r = (data: Record<string, unknown>) => {
      const x = resumeFromSaved(data);
      return [x.country, x.city, x.state];
    };
    expect(r({ country: 'IN', city: 'Pune' })).toEqual(['IN', 'Pune', '']);
    // Only the US has states.
    expect(r({ country: 'IN', city: 'Pune', state: 'NJ' })).toEqual(['IN', 'Pune', '']);
    expect(r({ city: 'Newark', state: 'NJ' })).toEqual(['US', 'Newark', 'NJ']);
    expect(r({ location: 'Austin, Texas' })).toEqual(['US', 'Austin', 'TX']);
    // "Outside the US" (asked before Country was): the person picks the country again.
    expect(r({ city: 'Lima', state: 'OUTSIDE_US' })).toEqual(['', 'Lima', '']);
    expect(r({ country: 'Narnia' })).toEqual(['', '', '']);
  });
});
