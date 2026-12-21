import { parseResumeWork } from './resume-work-prefill';

describe('resume work prefill', () => {
  const jobs = (text: string) =>
    parseResumeWork('Professional Experience\n' + text, new Date(2025, 0, 10));
  it.each([
    'Software Developer',
    'Data Analyst',
    'Software Engineer\nMachine Learning Engineer',
    'Associate',
    'Technical Skills\nSQL Server, Python',
    'Skills\nBarista',
  ])('avoids unsupported or ambiguous roles for %s', (text) => {
    expect(jobs(text).roles).toEqual([]);
  });
  it('uses explicit titles and caps distinct roles at three', () => {
    expect(
      parseResumeWork(
        'Casey Jones\nWarehouse Associate\nEmployment History\nCashier at Shop\nCashier\nDelivery Driver\nBarista',
      ).roles,
    ).toEqual(['warehouse', 'cashier', 'driver']);
  });
  it.each([
    ['Software Developer | January 2020 – July 2022', 2.5],
    ['Cashier\n01/2020 - 01/2021\nBarista 2021-01 to 2022-01', 2],
    ['Analyst Jan 2020 - Jan 2022\nDeveloper Jan 2021 - Jan 2023', 3],
    ['Data Analyst Aug 2023 - Present', 1],
    ['Engineer Jan 2024 - Current', 1],
    ['Engineer Jan 2021 - Jan 2022\nEducation\nUniversity Jan 2010 - Jan 2014', 1],
    ['Projects\nApp Jan 2019 - Jan 2024', undefined],
    ['Certifications\nCoursework Jan 2020 - Jan 2024', undefined],
    ['Jan 2020 - Jan 2023', undefined],
    ['Barista 2019 - 2022', undefined],
    ['Barista Jan 2023 - Jan 2020', undefined],
    ['Barista May 2022', undefined],
    ['Barista Jan 2024 - Aug 2029', undefined],
  ] as const)('counts distinct professional months in %s', (text, years) =>
    expect(jobs(text).experienceYears).toBe(years),
  );
  it.each([
    ['Spoken Languages: English, Hindi, Telugu', 'English, Hindi, Telugu'],
    [
      'Technical Skills\nProgramming Languages: Python, Java\nLanguage Proficiency\nFrench (Native)\nSpanish - Fluent',
      'French, Spanish',
    ],
    ['Languages: Python, Java, SQL, TypeScript', undefined],
    ['Languages: English, Python', undefined],
    ['Programming Languages: English', undefined],
    ['English and Spanish', undefined],
  ])('requires explicit spoken evidence in %s', (text, names) =>
    expect(parseResumeWork(text).languages).toBe(names),
  );
});
