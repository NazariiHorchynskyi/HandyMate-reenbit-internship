import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ArchiveCustomerButton } from './archive-customer-button';

describe('ArchiveCustomerButton', () => {
  let fixture: ComponentFixture<ArchiveCustomerButton>;
  let presses: number;

  beforeEach(() => {
    fixture = TestBed.createComponent(ArchiveCustomerButton);
    presses = 0;
    fixture.componentInstance.pressed.subscribe(() => presses++);
    fixture.detectChanges();
  });

  function button(): HTMLButtonElement {
    return (fixture.nativeElement as HTMLElement).querySelector('button')!;
  }

  it('is a button "Archive customer" with the archive icon that emits pressed', () => {
    expect(button().textContent?.trim()).toBe('Archive customer');
    expect(button().getAttribute('type')).toBe('button');
    expect(button().querySelector('app-icon')).not.toBeNull();

    button().click();
    expect(presses).toBe(1);
  });

  it('shows a spinner in place of the icon while busy, and cannot be tapped while disabled', () => {
    fixture.componentRef.setInput('busy', true);
    fixture.componentRef.setInput('disabled', true);
    fixture.detectChanges();

    expect(button().querySelector('app-spinner')).not.toBeNull();
    expect(button().querySelector('app-icon')).toBeNull();
    expect(button().getAttribute('aria-busy')).toBe('true');
    expect(button().disabled).toBe(true);
    button().click();
    expect(presses).toBe(0);
  });
});
