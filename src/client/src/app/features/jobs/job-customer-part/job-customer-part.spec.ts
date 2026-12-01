import { ComponentFixture, TestBed } from '@angular/core/testing';
import { JobCustomerResponse } from '../../../api/generated/api-client';
import { text } from '../jobs.testing';
import { JobCustomerPart } from './job-customer-part';

/*
 * The Customer part of the Job screen (Design Note 3.4-T1b, section 4.1): name, first phone, email and the Job's own
 * address. The phone is the only link. Found by visible text and the `tel:` link only. The heading "Customer" is tested
 * with the page.
 */

const CUSTOMER: JobCustomerResponse = {
  id: 'c-lena',
  name: 'Lena Park',
  email: 'lena.park@example.com',
  phone: '5552345678',
};
const ADDRESS = '48 Pine Ave, Austin, TX';

describe('JobCustomerPart', () => {
  let fixture: ComponentFixture<JobCustomerPart>;

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function show(customer: JobCustomerResponse, address: string | undefined): void {
    fixture = TestBed.createComponent(JobCustomerPart);
    fixture.componentRef.setInput('customer', customer);
    fixture.componentRef.setInput('address', address);
    fixture.detectChanges();
  }

  function links(): HTMLAnchorElement[] {
    return [...root().querySelectorAll<HTMLAnchorElement>('a')];
  }

  it('shows the name, email and the Job address', () => {
    show(CUSTOMER, ADDRESS);

    const whole = text(root());
    expect(whole).toContain('Lena Park');
    expect(whole).toContain('lena.park@example.com');
    expect(whole).toContain(ADDRESS);
  });

  it('shows the phone as (555) 234-5678, a link to tel:+15552345678, and no other link or button', () => {
    show(CUSTOMER, ADDRESS);

    expect(text(root())).toContain('(555) 234-5678');
    expect(links()).toHaveLength(1);
    expect(links()[0].getAttribute('href')).toBe('tel:+15552345678');
    expect(text(links()[0])).toContain('(555) 234-5678');
    // The name, email and address are plain text: nothing else is a link or a button.
    expect(root().querySelectorAll('button, [role="button"], [role="link"]')).toHaveLength(0);
  });

  it('leaves no phone line, no tel link and no address line for a Customer without a phone and a Job without an address', () => {
    show({ ...CUSTOMER, phone: undefined }, undefined);

    const whole = text(root());
    expect(whole).toContain('Lena Park');
    expect(whole).toContain('lena.park@example.com');
    expect(links()).toHaveLength(0);
    expect(root().querySelector('[href^="tel:"]')).toBeNull();
    expect(whole).not.toMatch(/\(\d{3}\) \d{3}-\d{4}/);
    expect(whole).not.toContain('undefined');
    expect(whole).not.toContain('null');
  });
});
