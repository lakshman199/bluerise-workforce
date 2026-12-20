import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { MyEmployerLink } from '@bluerise/shared-types';

import { EmployerLinkService } from '../../../core/api/employer.service';
import { EmployerLinkCard } from './employer-link-card';

const ACME = {
  companyCode: 'BR-7K3Q9M',
  companyName: 'Acme Logistics',
  emailDomain: 'acme.com',
};
const LINKED: MyEmployerLink = {
  ...ACME,
  status: 'active',
  method: 'work_email',
  workEmail: 'daniel@acme.com',
};

async function setup(mine: MyEmployerLink | null = null) {
  const api = {
    mine: vi.fn().mockResolvedValue(mine),
    lookup: vi.fn().mockResolvedValue(ACME),
    sendWorkEmailCode: vi.fn().mockResolvedValue(null),
    confirmWorkEmail: vi.fn().mockResolvedValue(LINKED),
    requestApproval: vi.fn().mockResolvedValue({
      ...LINKED,
      status: 'pending',
      method: 'employer_approval',
      workEmail: null,
    }),
    leave: vi.fn().mockResolvedValue(undefined),
  };
  TestBed.configureTestingModule({
    imports: [EmployerLinkCard],
    providers: [
      provideZonelessChangeDetection(),
      { provide: EmployerLinkService, useValue: api },
    ],
  });
  const fixture = TestBed.createComponent(EmployerLinkCard);
  await fixture.whenStable();
  const root = fixture.nativeElement as HTMLElement;

  const type = async (selector: string, value: string) => {
    const input = root.querySelector<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  };
  const submit = async () => {
    root.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  };
  return { fixture, root, api, type, submit };
}

describe('EmployerLinkCard', () => {
  it('joins with the company code and a confirmed company email', async () => {
    const { root, api, type, submit } = await setup();

    await type('#employer-code', 'br-7k3q9m');
    await submit();
    expect(api.lookup).toHaveBeenCalledWith('br-7k3q9m');
    expect(root.textContent).toContain('Joining Acme Logistics');

    await type('#employer-work-email', 'daniel@acme.com');
    await submit();
    expect(api.sendWorkEmailCode).toHaveBeenCalledWith('BR-7K3Q9M', 'daniel@acme.com');
    expect(root.textContent).toContain('We sent a 6-digit code to daniel@acme.com.');

    await type('#employer-email-code', '048213');
    await submit();
    expect(api.confirmWorkEmail).toHaveBeenCalledWith(
      'BR-7K3Q9M',
      'daniel@acme.com',
      '048213',
    );
    expect(root.textContent).toContain('Confirmed with daniel@acme.com');
  });

  it('stops an email at another domain before asking the API', async () => {
    const { root, api, type, submit } = await setup();
    await type('#employer-code', 'BR-7K3Q9M');
    await submit();
    await type('#employer-work-email', 'daniel@gmail.com');
    await submit();

    expect(api.sendWorkEmailCode).not.toHaveBeenCalled();
    expect(root.textContent).toContain('Use your company email ending in @acme.com.');
  });

  it('lets people without a company email ask the employer', async () => {
    const { fixture, root, api, type, submit } = await setup();
    await type('#employer-code', 'BR-7K3Q9M');
    await submit();

    const ask = [...root.querySelectorAll('button')].find((b) =>
      b.textContent?.includes("I don't have a company email"),
    )!;
    ask.click();
    await fixture.whenStable();

    expect(api.requestApproval).toHaveBeenCalledWith('BR-7K3Q9M');
    expect(root.textContent).toContain('Waiting for Acme Logistics to approve you');
  });

  it('shows the current employer', async () => {
    const { root } = await setup(LINKED);
    expect(root.textContent).toContain('Acme Logistics');
    expect(root.textContent).toContain('Leave company');
  });
});
