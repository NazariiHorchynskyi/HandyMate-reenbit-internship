import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CustomerListItemResponse } from '../../../api/generated/api-client';
import { ChooseCustomerRow } from './choose-customer-row';

const BROOKSIDE: CustomerListItemResponse = {
  id: 'id-brookside',
  name: 'Brookside Dental Office',
  email: 'frontdesk@brookside.example.com',
  phones: ['5550104417', '5559876543'],
  firstAddress: '400 Main St, Austin, TX',
};

describe('ChooseCustomerRow', () => {
  let fixture: ComponentFixture<ChooseCustomerRow>;

  function create(customer: CustomerListItemResponse, phone?: string): void {
    fixture = TestBed.createComponent(ChooseCustomerRow);
    fixture.componentRef.setInput('customer', customer);
    fixture.componentRef.setInput('phone', phone);
    fixture.detectChanges();
  }

  function lines(): string[] {
    return [...(fixture.nativeElement as HTMLElement).querySelectorAll('.text > span')].map(
      (line) => line.textContent!.trim(),
    );
  }

  it('is one button with the name, the email and the given phone formatted, and emits pressed', () => {
    create(BROOKSIDE, '5559876543');
    let presses = 0;
    fixture.componentInstance.pressed.subscribe(() => presses++);

    const buttons = (fixture.nativeElement as HTMLElement).querySelectorAll('button');
    expect(buttons).toHaveLength(1);
    expect(lines()).toEqual([BROOKSIDE.name, BROOKSIDE.email, '(555) 987-6543']);

    buttons[0].click();
    expect(presses).toBe(1);
  });

  it('has no phone line and never the Address without a phone', () => {
    create({ ...BROOKSIDE, phones: [] });

    expect(lines()).toEqual([BROOKSIDE.name, BROOKSIDE.email]);
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('Main St');
  });
});
