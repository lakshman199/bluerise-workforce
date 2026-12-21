import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

import { CreateJobSeekerDto } from './create-job-seeker.dto';

const valid = {
  firstName: 'Maria',
  lastName: 'Lopez',
  phone: '+12015550147',
  email: 'sample@example.com',
  addressLine1: '123 Main St',
  city: 'Jersey City',
  stateProvince: 'NJ',
  country: 'United States',
  postalCode: '07306',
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

  it('validates international contacts and rejects blank required fields', async () => {
    expect(
      await errorsFor({
        ...valid,
        phone: '+919876543210',
        postalCode: '110001',
        country: 'India',
      }),
    ).toEqual([]);
    expect(
      await errorsFor({
        ...valid,
        firstName: ' ',
        lastName: ' ',
        addressLine1: ' ',
        city: ' ',
        country: ' ',
        stateProvince: ' ',
        postalCode: '',
        titlePrefix: 'Sir',
        email: '',
      }),
    ).toEqual([
      'addressLine1',
      'city',
      'country',
      'email',
      'firstName',
      'lastName',
      'postalCode',
      'stateProvince',
      'titlePrefix',
    ]);
  });
  it('accepts optional answers left blank', async () => {
    expect(
      await errorsFor({
        ...valid,
        middleName: '',
        preferredName: '',
        titlePrefix: '',
        addressLine2: '',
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
        postalCode: 'ABCDE',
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
        'postalCode',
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
