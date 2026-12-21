import { resumeFromUpload } from './uploaded-resume';

describe('resumeFromUpload', () => {
  it('fills the resume from what Gemini read, with photo and video switched off', () => {
    const resume = resumeFromUpload('Maria Lopez\nmaria@example.com', {
      firstName: 'Maria',
      lastName: 'Lopez',
      email: 'maria@example.com',
      city: 'Newark',
    });
    expect(resume).toMatchObject({
      first: 'Maria',
      last: 'Lopez',
      email: 'maria@example.com',
      city: 'Newark',
      showPhoto: false,
      showVideo: false,
      videoLink: '',
    });
  });

  it('still gives a resume when the reader returned nothing', () => {
    expect(resumeFromUpload('Some text', {}).showPhoto).toBe(false);
  });
});
