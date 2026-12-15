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
});
