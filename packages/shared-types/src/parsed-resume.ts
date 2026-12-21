type Field = string | null;
interface Period {
  startDate: Field;
  endDate: Field;
}

/** Validated data returned by POST /resume-parser, independent of the saved resume. */
export interface ParsedResume {
  titlePrefix: Field;
  firstName: Field;
  middleName: Field;
  lastName: Field;
  preferredName: Field;
  phone: Field;
  email: Field;
  addressLine1: Field;
  addressLine2: Field;
  city: Field;
  stateProvince: Field;
  postalCode: Field;
  country: Field;
  professionalSummary: Field;
  workExperience: Array<
    Period & {
      jobTitle: Field;
      employer: Field;
      location: Field;
      current: boolean | null;
      bullets: string[];
    }
  >;
  education: Array<
    Period & {
      institution: Field;
      degree: Field;
      fieldOfStudy: Field;
      location: Field;
      gpa: Field;
    }
  >;
  technicalSkills: string[];
  spokenLanguages: string[];
  projects: Array<{
    name: Field;
    technologies: string[];
    description: Field;
    bullets: string[];
    link: Field;
  }>;
  certifications: Array<{ name: Field; issuer: Field; date: Field }>;
  websites: string[];
  github: Field;
  linkedin: Field;
}
