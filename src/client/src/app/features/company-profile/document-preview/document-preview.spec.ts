import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ProviderProfileResponse } from '../../../api/generated/api-client';
import { DocumentPreview } from './document-preview';

function profile(overrides: Partial<ProviderProfileResponse> = {}): ProviderProfileResponse {
  return {
    id: 'id',
    timeZoneId: 'America/Chicago',
    trialStartedAt: '2026-11-11T12:00:00Z',
    businessName: "Frank's Heating & Air",
    phones: ['5125550147', '7375550100'],
    address: '1208 Oak St, Austin, TX 78704',
    email: 'frank@franksheating.com',
    version: 1,
    readyToSend: true,
    taxName: undefined,
    taxRate: 0,
    logoUrl: undefined,
    ...overrides,
  };
}

describe('DocumentPreview', () => {
  let fixture: ComponentFixture<DocumentPreview>;

  function render(value: ProviderProfileResponse): HTMLElement {
    fixture = TestBed.createComponent(DocumentPreview);
    fixture.componentRef.setInput('profile', value);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('shows the heading, the bold name, the formatted phones, the address and the email', () => {
    const host = render(profile());

    expect(host.querySelector('h2')!.textContent).toBe('How it looks on your documents');
    expect(host.querySelector('.name')!.textContent).toBe("Frank's Heating & Air");
    expect([...host.querySelectorAll('.line')].map((line) => line.textContent)).toEqual([
      '(512) 555-0147',
      '(737) 555-0100',
      '1208 Oak St, Austin, TX 78704',
      'frank@franksheating.com',
    ]);
    expect(host.querySelector('section')!.getAttribute('aria-labelledby')).toBe(
      host.querySelector('h2')!.id,
    );
  });

  it('shows the initials when there is no logo', () => {
    const host = render(profile());

    expect(host.querySelector('.initials')!.textContent).toBe('FH');
    expect(host.querySelector('img')).toBeNull();
  });

  it('shows the logo when there is one, and the initials when its link does not open', async () => {
    const host = render(profile({ logoUrl: 'https://blob/logo.png' }));

    expect(host.querySelector('img')!.getAttribute('src')).toBe('https://blob/logo.png');
    expect(host.querySelector('.initials')).toBeNull();

    host.querySelector('img')!.dispatchEvent(new Event('error'));
    fixture.detectChanges();

    expect(host.querySelector('img')).toBeNull();
    expect(host.querySelector('.initials')!.textContent).toBe('FH');

    // A new link tries again.
    fixture.componentRef.setInput('profile', profile({ logoUrl: 'https://blob/logo2.png' }));
    fixture.detectChanges();
    expect(host.querySelector('img')!.getAttribute('src')).toBe('https://blob/logo2.png');
  });

  it('leaves out the address and the email when there are none', () => {
    const host = render(profile({ phones: ['5125550147'], address: undefined, email: undefined }));

    expect([...host.querySelectorAll('.line')].map((line) => line.textContent)).toEqual([
      '(512) 555-0147',
    ]);
  });
});
