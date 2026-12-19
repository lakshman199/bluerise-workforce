import { parseResumeContacts as parse } from './resume-prefill';

describe('Talent Pool contact parsing', () => {
  it.each([
    ['Maria Lopez', 'Maria', 'Lopez'],
    ['Anne-Marie K. Smith-Jones', 'Anne-Marie', 'Smith-Jones'],
    ['Ana Maria de la Cruz', 'Ana', 'de la Cruz'],
    ['James Michael Brown', 'James', 'Brown'],
    ['Luis van der Meer', 'Luis', 'van der Meer'],
  ])('reads a candidate header for %s', (name, firstName, lastName) => {
    expect(parse(name + '\nuser@example.com')).toMatchObject({
      firstName,
      lastName,
      email: 'user@example.com',
    });
  });

  it.each([
    '',
    'Professional Summary',
    'Blue Sky LLC',
    'Delivery Driver',
    'Ana Cruz\nJohn Reed',
    'john.smith',
    'Unknown',
  ])('does not guess a name from %s', (header) => {
    const result = parse(header + '\nuser@example.com');
    expect(result.firstName).toBeUndefined();
    expect(result.lastName).toBeUndefined();
  });

  it('returns only clear fields and stops before employer and reference details', () => {
    expect(
      parse(
        'Email: user+test@example.org\nWork Experience\nDallas, TX 75201\nReferences\nother@example.com\n2125550199',
      ),
    ).toEqual({ email: 'user+test@example.org' });
    expect(parse('Skills\nCooking\nID: 12345')).toEqual({});
  });

  it.each([
    'user@',
    'a..b@example.com',
    'a@-example.com',
    'a@example',
    'a@example.com b@example.org',
  ])('skips invalid or conflicting email %s', (line) => {
    expect(parse(line)).toEqual({});
  });

  it.each(['(312) 555-0142', '312.555.0142', '+1 312 555 0142', '3125550142'])(
    'normalizes %s',
    (phone) => {
      expect(parse(phone)).toEqual({ phone: '3125550142' });
    },
  );

  it('keeps repeated numbers but rejects conflicting and invalid ones', () => {
    expect(parse('3125550142 / (312) 555-0142').phone).toBe('3125550142');
    expect(parse('3125550142 / 2015550101').phone).toBeUndefined();
    expect(parse('5551234\n0000000000\n1234567890')).toEqual({});
  });

  it.each([
    ['Maya Reed', { firstName: 'Maya', lastName: 'Reed' }],
    ['Maya Anne Reed', { firstName: 'Maya', middleName: 'Anne', lastName: 'Reed' }],
    [
      'MAYA RAM KUMAR REED',
      { firstName: 'MAYA', middleName: 'RAM KUMAR', lastName: 'REED' },
    ],
    [
      'Dr. Maya L. de la Cruz',
      { titlePrefix: 'Dr.', firstName: 'Maya', middleName: 'L.', lastName: 'de la Cruz' },
    ],
  ])('parses only explicit identity parts from %s', (name, expected) =>
    expect(parse(name)).toEqual(expected),
  );
  it.each([
    ['Warrensburg, Missouri', 'Warrensburg', 'Missouri'],
    ['Warrensburg, MO', 'Warrensburg', 'MO'],
    ['Chicago, Illinois', 'Chicago', 'Illinois'],
    ['Austin, TX', 'Austin', 'TX'],
    ['New York, NY', 'New York', 'NY'],
    ['Warrensburg,\nMissouri', 'Warrensburg', 'Missouri'],
    ['Chicago, IL email@example.com', 'Chicago', 'IL'],
  ])('fills only explicit location fields for %s', (location, city, stateProvince) => {
    const result = parse(
      'Alex Smith\nSoftware Engineer\n' +
        location +
        '\n+1 660-238-5558\nemail@example.com',
    );
    expect(result).toMatchObject({ city, stateProvince });
    for (const key of ['addressLine1', 'addressLine2', 'postalCode', 'country'])
      expect(result).not.toHaveProperty(key);
  });
  it.each([
    'Work Experience\nExample Logistics',
    'Education\nExample University',
    'Example University',
    'Example Inc.',
  ])('ignores later locations after %s', (section) => {
    const later = '\n' + section + '\nChicago, IL 60618';
    expect(parse('Alex Smith\nalex@example.com' + later)).not.toHaveProperty('city');
    expect(parse('Warrensburg, Missouri' + later)).toEqual({
      city: 'Warrensburg',
      stateProvince: 'Missouri',
    });
  });
  it('keeps explicit address parts and never infers a country', () => {
    expect(parse('Warrensburg, Missouri')).toEqual({
      city: 'Warrensburg',
      stateProvince: 'Missouri',
    });
    expect(parse('123 Main St\nWarrensburg, MO 64093\nUnited States')).toEqual({
      addressLine1: '123 Main St',
      city: 'Warrensburg',
      stateProvince: 'MO',
      postalCode: '64093',
      country: 'United States',
    });
  });
  it('keeps international calling codes and explicit Indian postal details', () => {
    expect(
      parse('12 Lake Road\nUnit 4\nNew Delhi, Delhi 110001\nIndia\n+91 98765 43210'),
    ).toEqual({
      addressLine1: '12 Lake Road',
      addressLine2: 'Unit 4',
      city: 'New Delhi',
      stateProvince: 'Delhi',
      postalCode: '110001',
      country: 'India',
      phone: '+919876543210',
    });
  });
  it('requires ZIP context and keeps leading zeros', () => {
    expect(parse('Employee ID 12345').postalCode).toBeUndefined();
    expect(parse('Boise, ID 83702').postalCode).toBe('83702');
    expect(parse('Boston, MA 02108').postalCode).toBe('02108');
    expect(parse('ZIP code: 60618').postalCode).toBe('60618');
    expect(parse('ID 12345\n20123\nEmployer: Chicago, IL 60618')).toEqual({});
    expect(parse('Austin, TX 78701\nBoston, MA 02108').postalCode).toBeUndefined();
  });
});

describe('resume header layouts', () => {
  const contact = '660-555-0142 | sample@example.org';
  const details = { email: 'sample@example.org', phone: '6605550142' };

  it.each([
    ['  MAYA   REED  \nAI/ML Engineer\nWarrensburg, MO 64093', 'MAYA', 'REED', '64093'],
    ['Maya Reed AI/ML Engineer\nWarrensburg, Missouri\n64093', 'Maya', 'Reed', '64093'],
    [
      'Maya   J.   Reed - Data Analyst\n123 Main St, Boston, Massachusetts 02108',
      'Maya',
      'Reed',
      '02108',
    ],
    [
      'Resume\nAna-Maria de la Cruz\nAI/ML Engineer\nNewark, NJ\n07102',
      'Ana-Maria',
      'de la Cruz',
      '07102',
    ],
    ['Maya Reed\nAI/ML Engineer\nWarrensburg, MO', 'Maya', 'Reed', undefined],
    ['Maya Reed\nWarrensburg MO\nAI/ML Engineer', 'Maya', 'Reed', undefined],
    ['Maya Reed\nJersey City, New Jersey 07302', 'Maya', 'Reed', '07302'],
  ])('handles %s', (header, firstName, lastName, zip) => {
    const result = parse(header + '\n' + contact);
    expect(result).toMatchObject({ ...details, firstName, lastName });
    expect(result.postalCode).toBe(zip);
  });

  it('accepts a name immediately after contact information', () => {
    expect(parse(contact + '\nMaya Reed\nAI/ML Engineer')).toEqual({
      ...details,
      firstName: 'Maya',
      lastName: 'Reed',
    });
  });

  it.each([
    'AI/ML Engineer',
    'Blue Sky LLC',
    'Technical Skills',
    'Maya Reed\nChris Jones',
    'Maya Reed / Chris Jones',
    'Acme Technologies - Software Engineer',
  ])('does not infer a name from %s', (header) => {
    expect(parse(header + '\n' + contact).firstName).toBeUndefined();
  });

  it.each([
    'Job ID 64093',
    'Warrensburg, MO\nJob 64093',
    'Warrensburg, Missouri\n64093-55',
    'Warrensburg, MO\n64093 12345',
    'Date 20251',
    'Experience\nBoston, Massachusetts 02108',
    'Professional References\nMaya Reed\nBoston, MA\n02108',
    'Austin, TX 78701\nBoston, Massachusetts\n02108',
  ])('rejects unsafe ZIP context %s', (suffix) => {
    const parsed = parse(contact + '\n' + suffix);
    expect(parsed).toMatchObject(details);
    expect(parsed.postalCode).toBeUndefined();
    expect(parsed.country).toBeUndefined();
    expect(parsed.firstName).toBeUndefined();
  });
});
