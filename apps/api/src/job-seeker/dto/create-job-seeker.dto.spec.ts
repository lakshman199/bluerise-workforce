import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

import { CreateJobSeekerDto } from './create-job-seeker.dto';

const valid = {
  firstName: 'Maria',
  lastName: 'Lopez',
  phone: '201-555-0147',
  zip: '07306',
  workStatus: 'looking',
  roles: ['dish'],
  certifications: [],
  days: ['mon'],
  shifts: ['morning'],
  jobType: 'full',
  workAuthorized: false,
  consent: true,
};

async function errorsFor(payload: Record<string, unknown>) {
  const errors = await validate(plainToInstance(CreateJobSeekerDto, payload));
  return errors.map((e) => e.property).sort();
}

describe('CreateJobSeekerDto', () => {
  it('accepts the minimum required answers', async () => {
    expect(await errorsFor(valid)).toEqual([]);
  });

  it('accepts optional answers left blank', async () => {
    expect(
      await errorsFor({
        ...valid,
        email: '',
        experienceYears: '',
        expectedHourlyPay: null,
        travelMiles: '',
        hasCar: '',
        earliestStart: '',
        languages: '  ',
      }),
    ).toEqual([]);
  });

  it('rejects bad values for each kind of field', async () => {
    expect(
      await errorsFor({
        ...valid,
        firstName: '',
        phone: 'call me',
        email: 'nope',
        zip: 'ABCDE',
        workStatus: 'retired',
        roles: ['astronaut'],
        days: [],
        shifts: ['lunch'],
        jobType: 'gig',
        earliestStart: 'next week',
        travelMiles: 7,
        experienceYears: -1,
        expectedHourlyPay: 9999,
        workAuthorized: 'yes',
        consent: false,
      }),
    ).toEqual(
      [
        'consent',
        'earliestStart',
        'email',
        'expectedHourlyPay',
        'experienceYears',
        'firstName',
        'jobType',
        'phone',
        'roles',
        'shifts',
        'travelMiles',
        'workAuthorized',
        'workStatus',
        'zip',
      ].sort(),
    );
  });

  it('accepts an application without certificates, days, or shifts', async () => {
    const { certifications: _c, days: _d, shifts: _s, ...withoutThem } = valid;
    expect(await errorsFor(withoutThem)).toEqual([]);
  });

  it('requires a description only when Other is a chosen role', async () => {
    expect(await errorsFor({ ...valid, roles: ['other'] })).toEqual(['roleOther']);
    expect(await errorsFor({ ...valid, roles: ['other'], roleOther: 'Baker' })).toEqual(
      [],
    );
    expect(await errorsFor({ ...valid, roles: ['dish'], roleOther: '' })).toEqual([]);
  });
});
