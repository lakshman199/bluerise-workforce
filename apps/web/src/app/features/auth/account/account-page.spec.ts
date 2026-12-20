import { provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import type { AccountProfile } from '../../../core/auth/auth.models';
import { EmployerLinkService } from '../../../core/api/employer.service';
import { AuthService } from '../../../core/auth/auth.service';
import { AccountPage } from './account-page';

const PROFILE: AccountProfile = {
  email: 'ana@example.com',
  firstName: 'Ana',
  lastName: 'Lopez',
  accountType: 'job_seeker',
  companyName: '',
  phoneCountry: 'US',
  phone: '(201) 555-0148',
};

async function setup(profile: AccountProfile = PROFILE) {
  const auth = {
    profile: signal<AccountProfile | null>(profile),
    updateProfile: vi.fn().mockResolvedValue({ ok: true }),
    logOut: vi.fn().mockResolvedValue(undefined),
  };
  TestBed.configureTestingModule({
    imports: [AccountPage],
    providers: [
      provideZonelessChangeDetection(),
      provideRouter([]),
      { provide: AuthService, useValue: auth },
      {
        provide: EmployerLinkService,
        useValue: { mine: vi.fn().mockResolvedValue(null) },
      },
    ],
  });
  const fixture = TestBed.createComponent(AccountPage);
  await fixture.whenStable();
  return { fixture, root: fixture.nativeElement as HTMLElement, auth };
}

describe('AccountPage', () => {
  it('shows the phone with a labelled country code dropdown, United States first', async () => {
    const { root } = await setup();
    const country = root.querySelector<HTMLSelectElement>('#account-phone-country')!;

    expect(root.querySelector('label[for="account-phone-country"]')?.textContent).toBe(
      'Country code',
    );
    expect(country.options[0].value).toBe('US');
    expect(country.value).toBe('US');
    expect(root.querySelector('.auth__phone-face')?.textContent).toContain('+1');
    // An older saved number is shown in the 201-555-0148 style.
    expect(root.querySelector<HTMLInputElement>('#account-phone')?.value).toBe(
      '201-555-0148',
    );
  });

  it('opens on the saved country and saves a new one with the phone', async () => {
    const { fixture, root, auth } = await setup({ ...PROFILE, phoneCountry: 'IN' });
    const country = root.querySelector<HTMLSelectElement>('#account-phone-country')!;
    expect(country.value).toBe('IN');
    expect(root.querySelector('.auth__phone-face')?.textContent).toContain('+91');

    country.value = 'GB';
    country.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(root.querySelector('.auth__phone-face')?.textContent).toContain('+44');

    root.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    expect(auth.updateProfile).toHaveBeenCalledWith(
      expect.objectContaining({ phoneCountry: 'GB', phone: '201-555-0148' }),
    );
  });

  it('adds a dash after the 3rd and 6th digit while typing', async () => {
    const { fixture, root, auth } = await setup({ ...PROFILE, phone: '' });
    const phone = root.querySelector<HTMLInputElement>('#account-phone')!;
    for (const typed of [
      '2',
      '20',
      '201',
      '2015',
      '201-55',
      '201-555',
      '201-5550',
      '201-555-0148x',
    ]) {
      phone.value = typed;
      phone.setSelectionRange(typed.length, typed.length);
      phone.dispatchEvent(new Event('input'));
    }
    await fixture.whenStable();
    expect(phone.value).toBe('201-555-0148');

    root.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    expect(auth.updateProfile).toHaveBeenCalledWith(
      expect.objectContaining({ phone: '201-555-0148' }),
    );
  });
});
