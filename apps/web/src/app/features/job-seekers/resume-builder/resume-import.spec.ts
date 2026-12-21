import { countryCode, parseBuilderResume, ResumeImport } from './resume-import';
import { blankResume } from './resume-builder-data';
import { resumeFromSaved } from './saved-resume';

describe('Builder resume import', () => {
  it('maps supported structured information and ignores unsupported sections', () => {
    const job = {
      jobTitle: 'Graduate Student Employee',
      employer: 'Sample University',
      location: 'Chicago',
      startDate: '2023-01',
      endDate: null,
      current: true,
      bullets: ['Built tools', 'Led reviews'],
    };
    const school = {
      institution: 'Sample University',
      degree: 'MS',
      fieldOfStudy: 'Computing',
      location: 'Chicago',
      startDate: '2021',
      endDate: '2023-06',
      gpa: '3.8',
    };
    const result = parseBuilderResume('Skills: Python, Java, SQL', {
      firstName: 'Alex',
      lastName: 'Walker',
      email: 'alex@example.org',
      phone: '+12025550147',
      city: 'Chicago',
      stateProvince: 'Illinois',
      linkedin: 'https://linkedin.com/in/example',
      github: 'https://github.com/example',
      websites: ['https://example.org'],
      professionalSummary: 'My summary',
      workExperience: [
        job,
        { ...job, employer: 'Other', current: false, endDate: '2024' },
      ],
      education: [school, { ...school, degree: 'B.Tech', institution: 'Sample College' }],
      technicalSkills: ['Python', 'Java', 'SQL'],
      spokenLanguages: ['Telugu'],
      projects: [
        {
          name: 'Project',
          technologies: ['Java'],
          link: null,
          description: null,
          bullets: [],
        },
      ],
      certifications: [{ name: 'Cloud', issuer: 'Sample Inc', date: '2024' }],
    });
    expect(result.fields).toMatchObject({
      first: 'Alex',
      last: 'Walker',
      email: 'alex@example.org',
      phone: '202-555-0147',
      city: 'Chicago',
      state: 'IL',
      linkedin: 'https://linkedin.com/in/example',
      github: 'https://github.com/example',
      portfolio: 'https://example.org',
      summary: 'My summary',
    });
    expect(result.jobs).toHaveLength(2);
    expect(result.jobs[0]).toMatchObject({
      title: job.jobTitle,
      company: job.employer,
      place: 'Chicago',
      dates: '2023-01 – Present',
      desc: 'Built tools\nLed reviews',
    });
    expect(result.education).toHaveLength(2);
    expect(result.education[0]).toMatchObject({
      degree: 'MS in Computing',
      year: '2023',
    });
    expect(result.achievements[0]).toMatchObject({
      desc: 'Sample Inc',
      title: 'Cloud',
      year: '2024',
    });
    expect(result.skills.map((s) => s.name)).toEqual(['Python', 'Java', 'SQL']);
    expect(result.achievements).toHaveLength(1);
  });
  it('keeps local fields when structured data is partial', () => {
    const result = parseBuilderResume(
      'Alex Walker\nalex@example.org\nSkills\nPython\nExperience\nBarista | Cafe | Jan 2020 - Present',
      { professionalSummary: 'My summary', workExperience: [] },
    );
    expect(result.fields).toMatchObject({
      first: 'Alex',
      email: 'alex@example.org',
      summary: 'My summary',
    });
    expect(result.jobs[0].title).toBe('Barista');
    expect(result.skills.map((s) => s.name)).toEqual(['Python']);
  });
  const technical = [
    'Alex M. Walker',
    'Software Engineer',
    'Warrensburg, Missouri',
    'alex@example.com | 660-238-5558',
    'linkedin.com/in/alex | github.com/alex',
    'Portfolio: https://example.org',
    'Professional Summary',
    'I build reliable tools.',
    'Technical Skills',
    'Programming Languages: Python, Java, SQL',
    'Tools: Docker | Git',
    'Spoken Languages: English, Hindi',
    'Professional Experience',
    'Software Engineer | Example Labs | Chicago, IL | Jan 2023 - Present',
    '• Built a dashboard.',
    '• Led reviews.',
    'Data Analyst at Sample Inc',
    'Jan 2020 – Dec 2022',
    '- Created reports.',
    'Education',
    'State University | MS in Computer Science | 2021 - 2023',
    'BS in Mathematics',
    'Example College',
    '2019',
    'Projects',
    'Demo | Python',
    'Certifications',
    'Cloud Practitioner | Example Cloud | 2024',
    'Awards',
    'Team Prize | 2022',
  ].join('\n');
  it('uses supported fields without inventing a prefix, skill level or project', () => {
    const parsed = parseBuilderResume(technical);
    expect(parsed.fields).toMatchObject({
      first: 'Alex',
      last: 'Walker',
      title: 'Software Engineer',
      city: 'Warrensburg',
      state: 'MO',
      phone: '660-238-5558',
      email: 'alex@example.com',
      github: 'github.com/alex',
      linkedin: 'linkedin.com/in/alex',
      portfolio: 'https://example.org',
      summary: 'I build reliable tools.',
    });
    expect(parsed.skills.map((s) => s.name)).toEqual([
      'Python',
      'Java',
      'SQL',
      'Docker',
      'Git',
    ]);
    expect(parsed.jobs).toEqual([
      {
        title: 'Software Engineer',
        company: 'Example Labs',
        place: 'Chicago, IL',
        dates: 'Jan 2023 - Present',
        desc: '• Built a dashboard.\n• Led reviews.',
      },
      {
        title: 'Data Analyst',
        company: 'Sample Inc',
        place: '',
        dates: 'Jan 2020 – Dec 2022',
        desc: '- Created reports.',
      },
    ]);
    expect(parsed.education).toEqual([
      {
        school: 'State University',
        degree: 'MS in Computer Science',
        year: '2023',
        place: '',
      },
      { school: 'Example College', degree: 'BS in Mathematics', year: '2019', place: '' },
    ]);
    expect(parsed.achievements[0].title).toBe('Team Prize');
    expect(parsed.achievements[1]).toEqual({
      title: 'Cloud Practitioner',
      year: '2024',
      desc: 'Example Cloud',
    });
  });
  it('separates technical language rows and preserves a single employment description', () => {
    const parsed = parseBuilderResume(
      'Skills\nLanguages: Python, SQL\nTools: Docker\nWork History\nSoftware Engineer, Example Labs | Jan 2020 - Present\nBuilt reporting tools.\nEducation\nExample University | BS in Computing | 2019',
    );
    expect(parsed.skills.map((s) => s.name)).toEqual(['Python', 'SQL', 'Docker']);
    expect(parsed.jobs[0]).toMatchObject({
      title: 'Software Engineer',
      company: 'Example Labs',
      desc: 'Built reporting tools.',
    });
    expect(parsed.education).toHaveLength(1);
  });
  it('ignores ambiguous employers and absent summaries', () => {
    const parsed = parseBuilderResume(
      'Alex Walker\nalex@example.com\nWork Experience\nSoftware Developer\nJan 2020 - Present\nProjects\nDemo',
    );
    expect(parsed.fields).toMatchObject({ first: 'Alex', last: 'Walker', summary: '' });
    expect(parsed.jobs).toEqual([]);
  });
  it('protects manual and edited entries, saves unrated skills and consumes blank rows', () => {
    const importer = new ResumeImport();
    const current = blankResume();
    current.first = 'Manual';
    current.jobs[0].title = 'Software Engineer';
    current.jobs[0].company = 'example labs';
    const parsed = parseBuilderResume(technical);
    let id = 100;
    const result = importer.merge(current, parsed, () => id++);
    expect(result.first).toBe('Manual');
    expect(result.jobs.length).toBe(2);
    expect(result.education).toHaveLength(2);
    expect(result.achievements).toHaveLength(2);
    expect(resumeFromSaved(result).skills[0]).toEqual({ name: 'Python', level: '' });
    result.jobs[1].title = 'Updated';
    result.education.pop();
    expect(importer.merge(result, parsed, () => id++)).toEqual(result);
  });
});

describe('work experience layouts', () => {
  const restaurant = `WORK EXPERIENCE

Restaurant Team Member
Blue Fork Grill — Warrensburg, Missouri
June 2024 – Present

- Greet customers...
- Assist with food preparation...
- Follow food-safety procedures...

Food Service Assistant
Campus Café — Warrensburg, Missouri
August 2023 – May 2024

- Assisted customers...
- Prepared beverages...`;

  it('keeps both jobs, dates, locations and original bullets in order', () => {
    expect(parseBuilderResume(restaurant).jobs).toEqual([
      {
        title: 'Restaurant Team Member',
        company: 'Blue Fork Grill',
        place: 'Warrensburg, Missouri',
        dates: 'June 2024 – Present',
        desc: '- Greet customers...\n- Assist with food preparation...\n- Follow food-safety procedures...',
      },
      {
        title: 'Food Service Assistant',
        company: 'Campus Café',
        place: 'Warrensburg, Missouri',
        dates: 'August 2023 – May 2024',
        desc: '- Assisted customers...\n- Prepared beverages...',
      },
    ]);
  });
  it.each([
    [
      'Server | Blue Fork Grill\nWarrensburg, MO | June 2023 — May 2024\n• Took orders.',
      'June 2023 — May 2024',
      '• Took orders.',
    ],
    [
      'Blue Fork Grill\nServer\n06/2024 − Current\nWarrensburg, MO\n- Took orders.',
      '06/2024 - Current',
      '- Took orders.',
    ],
    [
      'Server\nBlue Fork Grill\nJune 2023 – May 2024\nWarrensburg, MO\nTook orders and prepared drinks.\nHelped with closing duties.',
      'June 2023 – May 2024',
      'Took orders and prepared drinks.\nHelped with closing duties.',
    ],
  ])('recognizes %s', (input, dates, desc) => {
    expect(parseBuilderResume('Work History\n' + input).jobs).toEqual([
      {
        title: 'Server',
        company: 'Blue Fork Grill',
        place: 'Warrensburg, MO',
        dates,
        desc,
      },
    ]);
  });
  it.each(['EDUCATION', 'Academic Projects', 'Projects', 'Skills', 'Certifications'])(
    'stops at %s',
    (heading) => {
      expect(
        parseBuilderResume(
          restaurant +
            '\n' +
            heading +
            '\nDeveloper | Example University\n2021 - 2022\n- Course project.',
        ).jobs,
      ).toEqual(parseBuilderResume(restaurant).jobs);
    },
  );
  it('rejects provider jobs sourced only from an education or project section', () => {
    const text = restaurant + '\nEducation\nExample University\nProjects\nSample App';
    const job = {
      jobTitle: 'Developer',
      employer: 'Example University',
      location: null,
      startDate: null,
      endDate: null,
      current: null,
      bullets: [],
    };
    expect(
      parseBuilderResume(text, {
        workExperience: [job, { ...job, employer: 'Sample App' }],
      }).jobs,
    ).toEqual(parseBuilderResume(restaurant).jobs);
  });
  it('combines incomplete Gemini results in source order without duplicate jobs', () => {
    const remote = {
      jobTitle: 'Food Service Assistant',
      employer: 'Campus Cafe',
      location: null,
      startDate: '2023-08',
      endDate: '2024-05',
      current: false,
      bullets: [],
    };
    const data = parseBuilderResume(restaurant, { workExperience: [remote, remote] });
    expect(data.jobs.map((job) => job.title)).toEqual([
      'Restaurant Team Member',
      'Food Service Assistant',
    ]);
    expect(data.jobs[1]).toMatchObject({
      place: 'Warrensburg, Missouri',
      dates: '2023-08 – 2024-05',
      desc: '- Assisted customers...\n- Prepared beverages...',
    });
  });
  it('ignores a swapped Gemini title and company when local work entries are clear', () => {
    const parsed = parseBuilderResume(restaurant, {
      workExperience: [
        {
          jobTitle: 'Blue Fork Grill',
          employer: 'Restaurant Team Member',
          location: null,
          startDate: null,
          endDate: null,
          current: null,
          bullets: [],
        },
      ],
    });
    expect(parsed.jobs).toEqual(parseBuilderResume(restaurant).jobs);
  });
  it('preserves manual jobs and edits across repeat uploads', () => {
    const importer = new ResumeImport();
    let id = 10;
    const current = blankResume();
    Object.assign(current.jobs[0], {
      title: 'Restaurant Team Member',
      company: 'Blue Fork Grill',
      desc: 'My own description',
    });
    const data = parseBuilderResume(restaurant);
    const first = importer.merge(current, data, () => id++);
    expect(first.jobs).toHaveLength(2);
    expect(first.jobs[0]).toEqual(current.jobs[0]);
    first.jobs[1].title = 'Edited title';
    expect(importer.merge(first, data, () => id++)).toEqual(first);
  });
});

describe('resume header mapping', () => {
  const job = {
    jobTitle: 'Software Engineer',
    employer: 'Sample Labs',
    location: null,
    startDate: '2020-01',
    endDate: '2022-07',
    current: false,
    bullets: [],
  };
  it('uses the latest role over a headline and counts overlapping dated jobs once', () => {
    const parsed = parseBuilderResume('Alex Walker\nData Analyst', {
      firstName: 'Alex',
      lastName: 'Walker',
      middleName: 'Sam',
      preferredName: 'A',
      country: 'Canada',
      stateProvince: 'Ontario',
      city: 'Ottawa',
      phone: '+16135550147',
      email: 'alex@example.org',
      linkedin: 'https://linkedin.com/in/alex',
      websites: ['https://alex.example.org'],
      workExperience: [
        job,
        { ...job, jobTitle: 'Intern', startDate: '2019-01', endDate: '2020-06' },
      ],
    });
    expect(parsed.fields).toMatchObject({
      first: 'Alex',
      last: 'Walker',
      title: 'Software Engineer',
      years: '3.5',
      country: 'CA',
      state: '',
      city: 'Ottawa',
      phone: '613-555-0147',
      email: 'alex@example.org',
      linkedin: 'https://linkedin.com/in/alex',
      portfolio: 'https://alex.example.org',
    });
  });
  it('uses a current job before previous jobs and does not infer country from phone or city', () => {
    const data = parseBuilderResume('Alex Walker\nAustin, TX\n+1 202-555-0147', {
      workExperience: [
        job,
        { ...job, jobTitle: 'Team Lead', current: true, endDate: null },
      ],
    });
    expect(data.fields).toMatchObject({
      title: 'Team Lead',
      city: 'Austin',
      country: 'US',
      state: 'TX',
    });
  });
  it('uses a local current role, an explicit headline or a blank title for isolated skills', () => {
    expect(
      parseBuilderResume('Work Experience\nCashier | Shop | Jan 2021 - Present').fields
        .title,
    ).toBe('Cashier');
    expect(
      parseBuilderResume('Alex Walker\nHeadline: Logistics Planner\nSkills\nSQL').fields
        .title,
    ).toBe('Logistics Planner');
    expect(parseBuilderResume('Skills\nJava, Python, SQL').fields.title).toBe('');
  });
  it('leaves manually entered and cleared header fields untouched', () => {
    const importer = new ResumeImport();
    const resume = {
      ...blankResume(),
      first: 'Manual',
      title: 'Writer',
      years: '7',
      portfolio: 'manual.org',
    };
    importer.edited.add('linkedin');
    const parsed = parseBuilderResume('', {
      firstName: 'New',
      lastName: 'Walker',
      country: 'India',
      linkedin: 'https://linkedin.com/in/new',
      websites: ['https://other.org'],
      workExperience: [job],
    });
    expect(importer.merge(resume, parsed, () => 100)).toMatchObject({
      first: 'Manual',
      last: 'Walker',
      title: 'Writer',
      years: '7',
      linkedin: '',
      portfolio: 'manual.org',
    });
  });
});

describe('printed skills', () => {
  for (const expected of [
    [
      'Customer Service',
      'Food Preparation',
      'Order Taking',
      'Teamwork',
      'Cleaning & Sanitation',
      'Food Safety',
      'Time Management',
      'Restocking',
      'Fast-Paced Service',
    ],
    [
      'Python',
      'Java',
      'SQL',
      'FastAPI',
      'PostgreSQL',
      'Docker',
      'Angular',
      'Machine Learning',
      'RAG',
    ],
  ]) {
    it(
      'preserves the complete list starting with ' +
        expected[0] +
        ' locally and with partial Gemini output',
      () => {
        const text =
          'Skills\n' +
          expected.join(' • ') +
          ' • ' +
          expected[0].toLowerCase() +
          '\nSpoken Languages: English';
        for (const parsed of [{}, { technicalSkills: [expected[0], 'Forklift'] }])
          expect(parseBuilderResume(text, parsed).skills).toEqual(
            expected.map((name) => ({ name, level: '' })),
          );
      },
    );
  }
  it('replaces stale imports but protects edits, explicit levels and deletions', () => {
    const importer = new ResumeImport();
    const state = blankResume();
    state.skills.push({ name: 'Custom', level: 'Expert' });
    const first = importer.merge(
      state,
      parseBuilderResume('Skills: custom, SQL (Advanced), Java, C++'),
      () => 1,
    );
    expect(first.skills[1].level).toBe('Advanced');
    first.skills[1] = { name: 'SQL', level: 'Expert' };
    importer.removeSkill('Java');
    const next = importer.merge(
      first,
      parseBuilderResume('Skills: Java, sql, Docker'),
      () => 2,
    );
    expect(next.skills).toEqual([
      { name: 'Custom', level: 'Expert' },
      { name: 'SQL', level: 'Expert' },
      { name: 'Docker', level: '' },
    ]);
  });
  it('rejects 69 incidental terms in work history even when returned by Gemini', () => {
    const terms = Array.from({ length: 69 }, (_, i) => 'Tool ' + i);
    const work =
      'Experience\nDeveloper | Studio | 2020 - Present\n- Used ' + terms.join(', ');
    expect(parseBuilderResume(work, { technicalSkills: terms }).skills).toEqual([]);
    expect(
      parseBuilderResume('Skills: SQL, sql, Java\n' + work, {
        technicalSkills: terms,
      }).skills.map((x) => x.name),
    ).toEqual(['SQL', 'Java']);
    expect(parseBuilderResume('Skills: ' + terms.join(', ')).skills).toHaveLength(24);
  });
  it('grounds remote names in the original text', () => {
    expect(
      parseBuilderResume('Tech stack: FastAPI, JavaScript', {
        technicalSkills: ['fastapi', 'Java', 'Cooking'],
      }).skills,
    ).toEqual([{ name: 'FastAPI', level: '' }]);
  });
});

describe('explicit candidate details', () => {
  it('maps only stated preferences and references and keeps them out of skills', () => {
    const source = parseBuilderResume(
      'Skills: Teamwork\nJob Preferences\nTarget role: Shift Supervisor\nCategory: Restaurant & Food Service\nWork mode: Full-time · Weekends\nTarget salary: $20–$24/hour\nReferences\nAna Lane | Manager | Grill | ana@example.org',
    );
    const importer = new ResumeImport();
    const r = importer.merge(blankResume(), source, () => 5);
    expect(r).toMatchObject({
      category: 'Restaurant & Food Service',
      positionType: 'Shift Supervisor',
      salaryMin: '20',
      salaryMax: '24',
      salaryUnit: 'hour',
      modes: ['Full Time', 'Weekends'],
      references: [
        {
          name: 'Ana Lane',
          role: 'Manager',
          company: 'Grill',
          contact: 'ana@example.org',
        },
      ],
      skills: [{ name: 'Teamwork', level: '' }],
    });
    r.salaryMin = '50';
    r.modes = ['Weekdays'];
    r.positionType = 'Chef';
    expect(importer.merge(r, source, () => 6)).toEqual(r);
  });
  it('does not treat historical pay or a reference heading as preferences or contact information', () => {
    const source = parseBuilderResume(
      'Work Experience\nCook | Cafe | 2021 - Present\nFull time $20/hour\nReferences\nAvailable upon request',
    );
    expect(source.references).toEqual([]);
    expect(source.modes).toEqual([]);
    expect(source.salary).toBeNull();
  });

  it('reads a stated country by name, code or common short form', () => {
    expect(countryCode('India')).toBe('IN');
    expect(countryCode('ca')).toBe('CA');
    expect(countryCode('U.S.A.')).toBe('US');
    expect(countryCode('United Kingdom')).toBe('GB');
    expect(countryCode('Atlantis')).toBe('');
    expect(countryCode('')).toBe('');
  });
  it('fills the country, and drops a US state that meets a chosen non-US country', () => {
    const data = parseBuilderResume('', { city: 'Austin', stateProvince: 'Texas' });
    expect(data.fields).toMatchObject({ country: 'US', state: 'TX' });
    expect(
      parseBuilderResume('', { country: 'India', stateProvince: 'Telangana' }).fields,
    ).toMatchObject({ country: 'IN', state: '' });
    const merged = new ResumeImport().merge(
      { ...blankResume(), country: 'IN' },
      data,
      () => 1,
    );
    expect(merged).toMatchObject({ country: 'IN', state: '', city: 'Austin' });
  });
});
