import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { CustomerResponse, CustomersClient } from '../../../api/generated/api-client';
import { CustomersPage } from './customers-page';

const ID = '0192f3a4-7c1e-7b52-9d6a-3f5e8a1b2c4e';

describe('CustomersPage', () => {
  let fixture: ComponentFixture<CustomersPage>;
  let createCustomer: ReturnType<typeof vi.fn>;
  let navigate: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    createCustomer = vi.fn(() =>
      of({
        id: ID,
        name: 'Ana Ruiz',
        email: 'ana@example.com',
        phones: [],
        addresses: [],
        onSiteContactName: undefined,
        onSiteContactPhone: undefined,
        privateNotes: undefined,
        version: 0,
        archivedAt: undefined,
      } satisfies CustomerResponse),
    );
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: CustomersClient, useValue: { createCustomer } },
        ToastService,
      ],
    });
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(CustomersPage);
    fixture.detectChanges();
  });

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function query<T extends Element>(selector: string): T | null {
    return root().querySelector<T>(selector);
  }

  function newButton(): HTMLButtonElement {
    return [...root().querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === 'New customer',
    )!;
  }

  async function settle(): Promise<void> {
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
  }

  async function open(): Promise<void> {
    newButton().focus();
    newButton().click();
    await settle();
  }

  function press(key: string, shiftKey = false): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true });
    (document.activeElement ?? document.body).dispatchEvent(event);
    return event;
  }

  async function type(id: string, value: string): Promise<void> {
    const field = query<HTMLInputElement>(`#${id}`)!;
    field.value = value;
    field.dispatchEvent(new Event('input'));
    await settle();
  }

  it('has New customer and, until the list exists, nothing else; it opens the form in a sheet titled "New customer", with the focus on Name, and with nothing typed closes on Esc, ✕ and the scrim, the focus returning to New customer', async () => {
    expect(newButton().textContent?.trim()).toBe('New customer');
    expect(root().querySelectorAll('button')).toHaveLength(1);
    expect(root().querySelector('h1, h2')).toBeNull();
    expect(query('app-sheet')).toBeNull();

    await open();

    expect(query('[role="dialog"]')).not.toBeNull();
    expect(query('[role="dialog"] h2')?.textContent?.trim()).toBe('New customer');
    expect(document.activeElement).toBe(query('#customer-name'));

    press('Escape');
    await settle();
    expect(query('app-sheet')).toBeNull();
    expect(document.activeElement).toBe(newButton());

    await open();
    query<HTMLButtonElement>('.close')!.click();
    await settle();
    expect(query('app-sheet')).toBeNull();

    await open();
    query<HTMLElement>('.scrim')!.click();
    await settle();
    expect(query('app-sheet')).toBeNull();
    expect(document.activeElement).toBe(newButton());
  });

  it('with something typed, the scrim does nothing and Esc asks; Discard closes, returns the focus to New customer, and reopening is empty', async () => {
    await open();
    await type('customer-name', 'Ana');

    query<HTMLElement>('.scrim')!.click();
    await settle();
    expect(query('app-sheet')).not.toBeNull();
    expect(query('.discard')).toBeNull();

    press('Escape');
    await settle();
    expect(query('.footer .discard')?.textContent?.trim()).toBe('Discard changes?');
    expect(query('app-sheet')).not.toBeNull();

    [...root().querySelectorAll('button')]
      .find((b) => b.textContent?.trim() === 'Discard')!
      .click();
    await settle();

    expect(query('app-sheet')).toBeNull();
    expect(document.activeElement).toBe(newButton());

    await open();
    expect(query<HTMLInputElement>('#customer-name')!.value).toBe('');
  });

  it('stays open and goes nowhere when a field is wrong, then goes to the saved customer and closes the sheet after Save', async () => {
    await open();
    query<HTMLButtonElement>('button[type="submit"]')!.click();
    await settle();

    expect(navigate).not.toHaveBeenCalled();
    expect(query('app-sheet')).not.toBeNull();

    await type('customer-name', 'Ana Ruiz');
    await type('customer-email', 'ana@example.com');
    query<HTMLButtonElement>('button[type="submit"]')!.click();
    await settle();

    expect(createCustomer).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith(['/customers', ID]);
    expect(query('app-sheet')).toBeNull();
    expect(TestBed.inject(ToastService).toast()?.message).toBe('Saved.');
  });
});
