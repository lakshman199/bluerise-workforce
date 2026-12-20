/**
 * Resume builder data: the shape of a resume, the blank and sample resumes, and the option
 * lists (job categories, work modes, skill suggestions). Front end only for now: nothing
 * here is sent to the API. See docs/design/job-seeker/job-seeker-resume-builder-spec.md.
 */

import { US_COUNTRY, countryName, usStateName } from '@bluerise/shared-types';

import { DEFAULT_PHONE_COUNTRY } from '../../../core/phone/phone-countries';

export type SalaryUnit = 'year' | 'hour';
export type SkillLevel = 'Beginner' | 'Intermediate' | 'Advanced' | 'Expert';

export interface ResumeJob {
  id: number;
  title: string;
  company: string;
  place: string;
  dates: string;
  desc: string;
}

export interface ResumeEducation {
  id: number;
  school: string;
  degree: string;
  place: string;
  year: string;
}

export interface ResumeSkill {
  name: string;
  level: SkillLevel;
}

export interface ResumeAchievement {
  id: number;
  title: string;
  year: string;
  desc: string;
}

export interface ResumeReference {
  id: number;
  name: string;
  role: string;
  company: string;
  contact: string;
}

export interface Resume {
  first: string;
  last: string;
  title: string;
  years: string;
  email: string;
  /** Two-letter country code for the phone's calling code, e.g. "US" for +1. */
  phoneCountry: string;
  phone: string;
  /** ISO country code such as "US" or "IN", or '' when not picked yet. */
  country: string;
  city: string;
  /** A US state code such as "NJ"; '' outside the US or when not picked yet. */
  state: string;
  linkedin: string;
  github: string;
  portfolio: string;

  category: string;
  positionType: string;
  modes: string[];
  salaryUnit: SalaryUnit;
  salaryMin: string;
  salaryMax: string;
  relocate: boolean;

  videoLink: string;
  /** The words to read in the 90-second video, shown as a teleprompter while recording. */
  pitch: string;
  showPhoto: boolean;
  showVideo: boolean;
  showLogo: boolean;

  summary: string;
  jobs: ResumeJob[];
  education: ResumeEducation[];
  skills: ResumeSkill[];
  showLevels: boolean;
  achievements: ResumeAchievement[];
  references: ResumeReference[];
}

/** Text fields of the resume, the ones a plain text input can edit. */
export type ResumeTextField = {
  [K in keyof Resume]: Resume[K] extends string ? K : never;
}[keyof Resume];

/** Toggle fields of the resume, the ones a checkbox can edit. */
export type ResumeFlagField = {
  [K in keyof Resume]: Resume[K] extends boolean ? K : never;
}[keyof Resume];

export type SectionId =
  | 'personal'
  | 'prefs'
  | 'digital'
  | 'summary'
  | 'work'
  | 'edu'
  | 'skills'
  | 'ach'
  | 'refs';

export interface FormSection {
  id: SectionId;
  title: string;
  sub: string;
}

/** The numbered form sections. Digital Profile (photo, video) comes last, after the written details. */
export const FORM_SECTIONS: readonly FormSection[] = [
  {
    id: 'personal',
    title: 'Personal Information',
    sub: 'Your contact details and professional links',
  },
  {
    id: 'prefs',
    title: 'Job Preferences',
    sub: 'Category, position, work mode and salary',
  },
  {
    id: 'summary',
    title: 'Professional Summary',
    sub: 'A short overview of your background',
  },
  { id: 'work', title: 'Work Experience', sub: 'Add your experience, most recent first' },
  { id: 'edu', title: 'Education', sub: 'Your schools, programs and certificates' },
  { id: 'skills', title: 'Skills', sub: 'Pick from suggestions or add your own' },
  { id: 'ach', title: 'Achievements & Awards', sub: 'Highlight things you are proud of' },
  { id: 'refs', title: 'References', sub: 'People who can vouch for your work' },
  { id: 'digital', title: 'Digital Profile', sub: 'Profile photo and 90-second video' },
] as const;

/** Job categories for the resume, grouped as in the approved mockup. */
export const JOB_CATEGORY_GROUPS: readonly {
  label: string;
  options: readonly string[];
}[] = [
  {
    label: 'Hospitality',
    options: ['Restaurant & Food Service', 'Hotel & Housekeeping'],
  },
  {
    label: 'Hands-on work',
    options: [
      'Warehouse & Logistics',
      'Construction & Trades',
      'Cleaning & Janitorial',
      'Driving & Delivery',
      'Landscaping & Snow Removal',
    ],
  },
  {
    label: 'Services',
    options: [
      'Retail & Convenience Store',
      'Beauty & Nail Salon',
      'Car Wash & Auto Care',
      'Healthcare Support',
    ],
  },
  {
    label: 'Office & tech',
    options: ['Office & Administration', 'IT & Software', 'Accounting & Finance'],
  },
] as const;

/** Desired position types for each job category (keys match JOB_CATEGORY_GROUPS options). */
export const POSITION_TYPES: Readonly<Record<string, readonly string[]>> = {
  'Restaurant & Food Service': [
    'Line Cook',
    'Prep Cook',
    'Dishwasher',
    'Server',
    'Host/Hostess',
    'Bartender',
    'Barista',
    'Busser',
    'Food Runner',
    'Kitchen Porter',
    'Fast Food Crew Member',
    'Shift Supervisor',
    'Kitchen Manager',
  ],
  'Hotel & Housekeeping': [
    'Room Attendant / Housekeeper',
    'Front Desk Agent',
    'Night Auditor',
    'Bellman / Porter',
    'Laundry Attendant',
    'Valet Attendant',
    'Maintenance Technician',
    'Concierge',
    'Housekeeping Supervisor',
  ],
  'Warehouse & Logistics': [
    'Warehouse Associate',
    'Picker/Packer',
    'Forklift Operator',
    'Shipping & Receiving Clerk',
    'Material Handler',
    'Inventory Control Specialist',
    'Loader/Unloader',
    'Yard Jockey',
    'Shift Lead',
  ],
  'Construction & Trades': [
    'General Laborer',
    'Carpenter',
    'Electrician',
    'Plumber',
    'HVAC Technician',
    'Painter',
    'Drywall Installer',
    'Welder',
    'Mason',
    'Heavy Equipment Operator',
    'Site Supervisor',
  ],
  'Cleaning & Janitorial': [
    'Janitor / Custodian',
    'Commercial Cleaner',
    'Day Porter',
    'Floor Technician',
    'Post-Construction Cleaner',
    'Sanitization Technician',
    'Housekeeping Aide',
  ],
  'Driving & Delivery': [
    'Delivery Driver (Van / Box Truck)',
    'CDL Truck Driver (Class A / Class B)',
    'Courier',
    'Route Driver',
    'Rideshare / Shuttle Driver',
    'Mover / Helper',
  ],
  'Landscaping & Snow Removal': [
    'Landscape Laborer',
    'Lawn Care Technician',
    'Grounds Maintenance Worker',
    'Irrigation Technician',
    'Tree Trimmer',
    'Snow Plow Operator',
    'Shoveler',
  ],
  'Retail & Convenience Store': [
    'Cashier',
    'Store Associate',
    'Stocker / Merchandiser',
    'Night Stocker',
    'Deli / Bakery Clerk',
    'Gas Station Attendant',
    'Customer Service Representative',
    'Assistant Store Manager',
  ],
  'Beauty & Nail Salon': [
    'Nail Technician',
    'Hair Stylist',
    'Barber',
    'Esthetician',
    'Lash / Brow Technician',
    'Salon Receptionist',
    'Shampoo Assistant',
    'Makeup Artist',
  ],
  'Car Wash & Auto Care': [
    'Car Wash Attendant',
    'Auto Detailer',
    'Lube & Tire Technician',
    'Auto Mechanic',
    'Service Advisor',
    'Lot Attendant',
  ],
  'Healthcare Support': [
    'Certified Nursing Assistant (CNA)',
    'Home Health Aide (HHA)',
    'Medical Assistant',
    'Caregiver',
    'Phlebotomist',
    'Patient Transporter',
    'Medical Receptionist',
    'Dietary Aide',
  ],
  'Office & Administration': [
    'Administrative Assistant',
    'Receptionist',
    'Data Entry Clerk',
    'Office Manager',
    'Customer Support Representative',
    'Executive Assistant',
    'File / Mailroom Clerk',
    'Billing Clerk',
  ],
  'IT & Software': [
    'IT Support / Help Desk Technician',
    'Software Developer',
    'QA Tester',
    'Network Administrator',
    'Systems Analyst',
    'Web Developer',
    'Data Analyst',
  ],
  'Accounting & Finance': [
    'Bookkeeper',
    'Accounts Payable / Receivable Clerk',
    'Payroll Specialist',
    'Staff Accountant',
    'Tax Preparer',
    'Financial Analyst',
    'Audit Clerk',
  ],
};

export const WORK_MODES: readonly string[] = [
  'Part Time',
  'Full Time',
  'Weekends',
  'Weekdays',
];

export const SKILL_LEVELS: readonly SkillLevel[] = [
  'Beginner',
  'Intermediate',
  'Advanced',
  'Expert',
];

/** Tap-to-add skill suggestions, by category. */
export const SKILL_SUGGESTIONS: readonly { label: string; skills: readonly string[] }[] =
  [
    {
      label: 'Food Service',
      skills: [
        'Food safety',
        'Line cooking',
        'Food prep',
        'Grill & sauté',
        'Cash handling',
        'Barista',
        'Customer service',
      ],
    },
    {
      label: 'Warehouse',
      skills: [
        'Forklift',
        'Pallet jack',
        'Inventory',
        'Shipping & receiving',
        'Order picking',
        'Packing',
      ],
    },
    {
      label: 'Trades',
      skills: [
        'Painting',
        'Drywall',
        'Carpentry',
        'Power tools',
        'Snow removal',
        'Landscaping',
      ],
    },
    {
      label: 'Office & Tech',
      skills: [
        'Microsoft Excel',
        'Data entry',
        'Scheduling',
        'QuickBooks',
        'SQL',
        'Python',
      ],
    },
    {
      label: 'Soft skills',
      skills: [
        'Teamwork',
        'Communication',
        'Reliability',
        'Problem solving',
        'Leadership',
        'Time management',
      ],
    },
  ] as const;

/** Upload limits from the spec. */
export const PHOTO_MAX_BYTES = 5 * 1024 * 1024;
export const VIDEO_MAX_BYTES = 100 * 1024 * 1024;
/** A little slack over 90 seconds before warning. */
export const VIDEO_WARN_SECONDS = 95;

export const blankJob = (id: number): ResumeJob => ({
  id,
  title: '',
  company: '',
  place: '',
  dates: '',
  desc: '',
});

export const blankEducation = (id: number): ResumeEducation => ({
  id,
  school: '',
  degree: '',
  place: '',
  year: '',
});

export const blankAchievement = (id: number): ResumeAchievement => ({
  id,
  title: '',
  year: '',
  desc: '',
});

export const blankReference = (id: number): ResumeReference => ({
  id,
  name: '',
  role: '',
  company: '',
  contact: '',
});

/** What Clear all leaves: every field empty, one empty job and school to start typing in. */
export function blankResume(): Resume {
  return {
    first: '',
    last: '',
    title: '',
    years: '',
    email: '',
    phoneCountry: DEFAULT_PHONE_COUNTRY,
    phone: '',
    country: '',
    city: '',
    state: '',
    linkedin: '',
    github: '',
    portfolio: '',
    category: '',
    positionType: '',
    modes: [],
    salaryUnit: 'year',
    salaryMin: '',
    salaryMax: '',
    relocate: false,
    videoLink: '',
    pitch: '',
    showPhoto: true,
    showVideo: true,
    showLogo: true,
    summary: '',
    jobs: [blankJob(1)],
    education: [blankEducation(1)],
    skills: [],
    showLevels: true,
    achievements: [],
    references: [],
  };
}

/** A made-up sample person, used when the page opens and by Fill sample. */
export function sampleResume(): Resume {
  return {
    ...blankResume(),
    first: 'Daniel',
    last: 'Rivera',
    title: 'Shift Supervisor',
    years: '7',
    email: 'daniel.rivera@email.com',
    phone: '201-555-0148',
    country: 'US',
    city: 'Jersey City',
    state: 'NJ',
    linkedin: 'linkedin.com/in/danielrivera',
    portfolio: 'danielrivera.com',
    category: 'Restaurant & Food Service',
    positionType: 'Shift Supervisor',
    modes: ['Full Time', 'Weekends'],
    salaryUnit: 'hour',
    salaryMin: '20',
    salaryMax: '24',
    videoLink: 'https://www.youtube.com/',
    pitch:
      'Hi, I’m Daniel Rivera. I’m a shift supervisor in Jersey City, and I’ve spent seven years working in busy restaurant kitchens.\n\nRight now I lead the evening shift at Harbor Grill in Hoboken. I run a team of eight cooks. I make sure prep is ready, inventory is tracked every week, and the line keeps moving when we get slammed.\n\nFood safety is something I take seriously. I’m a ServSafe certified food protection manager, so I know how to keep a kitchen clean, safe and ready for inspection. I also like training new cooks. I show them the station, I stay patient, and I help them get confident fast. In 2023 I was named Employee of the Month.\n\nI studied culinary arts at Hudson County Community College, and I’m always learning on the job.\n\nI’m looking for a full-time kitchen shift supervisor role, and I’m happy to work weekends. I’m dependable, I show up on time, and I care about the people I work with and the food we serve.\n\nIf you need someone who can lead a team and keep a kitchen running smoothly, I’d love to talk. Thank you for watching.',
    summary:
      'Dependable shift supervisor with 7 years in busy restaurant kitchens. I train new cooks, keep food safety tight, and keep the line moving during rush.',
    jobs: [
      {
        id: 1,
        title: 'Shift Supervisor',
        company: 'Harbor Grill',
        place: 'Hoboken, NJ',
        dates: '2021 – Present',
        desc: 'Lead a team of 8 cooks on evening shifts. Track prep and inventory each week.',
      },
    ],
    education: [
      {
        id: 1,
        school: 'Hudson County Community College',
        degree: 'Culinary Arts Certificate',
        place: 'Jersey City, NJ',
        year: '2017',
      },
    ],
    skills: [
      { name: 'Food safety', level: 'Expert' },
      { name: 'Line cooking', level: 'Advanced' },
      { name: 'Inventory', level: 'Advanced' },
      { name: 'Leadership', level: 'Intermediate' },
    ],
    achievements: [
      { id: 1, title: 'Employee of the Month, Harbor Grill', year: '2023', desc: '' },
      {
        id: 2,
        title: 'ServSafe Food Protection Manager',
        year: '2022',
        desc: 'Certified food safety manager',
      },
    ],
    references: [
      {
        id: 1,
        name: 'Maria Lopez',
        role: 'Former manager',
        company: 'Harbor Grill',
        contact: 'Available on request',
      },
    ],
  };
}

/** "Jersey City, NJ" for the resume in the US; "Pune, India" elsewhere. */
export function locationText(r: Pick<Resume, 'city' | 'state' | 'country'>): string {
  const city = r.city.trim();
  const place =
    r.country && r.country !== US_COUNTRY
      ? countryName(r.country)
      : usStateName(r.state)
        ? r.state
        : '';
  return [city, place].filter(Boolean).join(', ');
}

/** Required fields of section 1 that are still empty, by label. */
export function missingRequired(r: Resume): string[] {
  const required: [string, string][] = [
    ['First name', r.first],
    ['Last name', r.last],
    ['Email', r.email],
    ['Phone', r.phone],
    ['Country', r.country],
    ['City', r.city],
  ];
  if (r.country === US_COUNTRY) required.push(['State', r.state]);
  return required.filter(([, value]) => !value.trim()).map(([label]) => label);
}

/** How much each section adds to the completion score. Job Preferences counts double. */
export const SECTION_WEIGHTS: Readonly<Record<SectionId, number>> = {
  personal: 10,
  prefs: 20,
  summary: 10,
  work: 10,
  edu: 10,
  skills: 10,
  ach: 10,
  refs: 10,
  digital: 10,
};

/** Media that lives outside the resume object (files stay in the page, not the data). */
export interface ResumeMedia {
  hasPhoto: boolean;
  hasVideo: boolean;
}

const filled = (value: string) => !!value.trim();

/** Which sections count as complete. Repeatable lists need at least one real entry. */
export function completedSections(
  r: Resume,
  media: ResumeMedia,
): Record<SectionId, boolean> {
  return {
    personal: missingRequired(r).length === 0,
    prefs: filled(r.category) && filled(r.positionType) && r.modes.length > 0,
    summary: filled(r.summary),
    work: r.jobs.some((j) => filled(j.title) && filled(j.company)),
    edu: r.education.some((e) => filled(e.school)),
    skills: r.skills.length > 0,
    ach: r.achievements.some((a) => filled(a.title)),
    refs: r.references.some((ref) => filled(ref.name) && filled(ref.contact)),
    digital: media.hasPhoto || media.hasVideo || filled(r.videoLink),
  };
}

/** 0 to 100: the weights of the completed sections added up. */
export function completionPercent(done: Record<SectionId, boolean>): number {
  return (Object.keys(SECTION_WEIGHTS) as SectionId[])
    .filter((id) => done[id])
    .reduce((sum, id) => sum + SECTION_WEIGHTS[id], 0);
}

/** Speaking pace used to estimate how long a pitch takes to read aloud. */
export const PITCH_WORDS_PER_MINUTE = 140;

/**
 * The resume as plain text for the AI pitch writer. Sections 1 to 8 only, and on purpose
 * without email, phone, web links, salary or references: the pitch does not need them.
 */
export function pitchDetails(r: Resume): string {
  const lines: string[] = [];
  const add = (label: string, value: string) => {
    if (value.trim()) lines.push(`${label}: ${value.trim()}`);
  };

  add('First name', r.first);
  add('Professional title', r.title);
  add('Years of experience', r.years);
  add('Location', locationText(r));
  add('Job category', r.category);
  add('Position wanted', r.positionType);
  add('Work schedule wanted', r.modes.join(', '));
  if (r.relocate) lines.push('Open to relocating');
  add('Summary', r.summary);

  for (const job of r.jobs) {
    const head = [job.title, job.company]
      .map((v) => v.trim())
      .filter(Boolean)
      .join(' at ');
    if (!head && !job.desc.trim()) continue;
    const when = [job.place, job.dates]
      .map((v) => v.trim())
      .filter(Boolean)
      .join(', ');
    add(
      'Job',
      [head, when && `(${when})`, job.desc.trim() && `- ${job.desc.trim()}`]
        .filter(Boolean)
        .join(' '),
    );
  }
  for (const ed of r.education) {
    const text = [ed.degree, ed.school, ed.year]
      .map((v) => v.trim())
      .filter(Boolean)
      .join(', ');
    add('Education', text);
  }
  add('Skills', r.skills.map((s) => `${s.name} (${s.level})`).join(', '));
  for (const a of r.achievements) {
    if (!a.title.trim()) continue;
    add(
      'Achievement',
      [a.title, a.year, a.desc]
        .map((v) => v.trim())
        .filter(Boolean)
        .join(', '),
    );
  }

  return lines.join('\n');
}
