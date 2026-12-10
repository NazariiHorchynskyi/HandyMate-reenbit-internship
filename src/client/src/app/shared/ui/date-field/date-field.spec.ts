import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { fieldValue, pickerButton, pickerField } from '../picker-dialog/picker-dialog.testing';
import { DateField } from './date-field';
import { dayButton, dayButtons, monthButton, pickDate, shownMonth } from './date-field.testing';

@Component({
  imports: [DateField],
  template: `
    <label id="date-label" for="date">Date <span aria-hidden="true">*</span></label>
    <app-date-field
      inputId="date"
      labelId="date-label"
      [(value)]="value"
      [minDate]="min()"
      [today]="today()"
      [readonly]="readonly()"
      [required]="true"
      [showError]="showError()"
      [describedBy]="showError() ? 'date-error' : null"
    />
    <p id="date-error">Choose a date.</p>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly value = signal('2026-12-12');
  readonly min = signal('2026-12-09');
  readonly today = signal('2026-12-09');
  readonly readonly = signal(false);
  readonly showError = signal(false);
}

/*
 * The Date field (BUG-014): MM/DD/YYYY on every phone, and our calendar dialog with Cally's grid inside. "Today" is the
 * Provider's Wed, 12/09/2026, the earliest day too, and the value Sat, 12/12/2026, unless a test says otherwise.
 */
describe('DateField', () => {
  let fixture: ComponentFixture<Host>;

  afterEach(() => (fixture?.nativeElement as HTMLElement | undefined)?.remove());

  async function settle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      fixture.detectChanges();
      await fixture.whenStable();
      await new Promise((resolve) => setTimeout(resolve));
    }
  }

  async function render(change: (host: Host) => void = () => undefined): Promise<void> {
    fixture = TestBed.createComponent(Host);
    change(fixture.componentInstance);
    document.body.appendChild(fixture.nativeElement as HTMLElement);
    await settle();
  }

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function field(): HTMLButtonElement {
    return pickerField(root(), 'Date');
  }

  function name(element: Element): string {
    return (element.getAttribute('aria-labelledby') ?? '')
      .split(' ')
      .map((id) => document.getElementById(id)?.textContent?.replace(/\s+/g, ' ').trim() ?? '')
      .join(' ');
  }

  function dialog(): HTMLElement | null {
    return root().querySelector('[role="dialog"]');
  }

  function calendar(): HTMLElement & { value: string; min: string; today: string } {
    return dialog()!.querySelector('calendar-date')!;
  }

  async function openPicker(): Promise<void> {
    field().click();
    await settle();
  }

  async function tap(element: HTMLElement): Promise<void> {
    element.click();
    await settle();
  }

  function heading(): string {
    return dialog()!.querySelector('.chosen')!.textContent!.trim();
  }

  it('shows the date as MM/DD/YYYY, named by its label, "required" and the date', async () => {
    await render((host) => host.value.set('2026-12-02'));

    expect(field().textContent?.trim()).toBe('12/02/2026');
    expect(name(field())).toBe('Date * required 12/02/2026');
    expect(field().getAttribute('aria-haspopup')).toBe('dialog');
    expect(fieldValue(field())).toBe('2026-12-02');
  });

  it('opens "Select date" on the month of the value, with the chosen day as "Sat, Dec 12" and a US calendar', async () => {
    await render();

    await openPicker();

    const shown = dialog()!;
    expect(document.getElementById(shown.getAttribute('aria-labelledby')!)?.textContent).toBe(
      'Select date',
    );
    expect(heading()).toBe('Sat, Dec 12');
    expect(shownMonth(calendar())).toBe('December 2026');
    expect(calendar().getAttribute('locale')).toBe('en-US');
    expect(calendar().getAttribute('first-day-of-week')).toBe('7');
    expect(calendar().value).toBe('2026-12-12');
    expect(dayButton(calendar(), 12, 12)!.getAttribute('aria-pressed')).toBe('true');
  });

  it('opens an empty field on the later of the earliest day and today, chosen, so OK writes it', async () => {
    await render((host) => {
      host.value.set('');
      host.today.set('2026-12-09');
      host.min.set('2026-12-11');
    });
    expect(field().textContent?.trim()).toBe('Choose date');

    await openPicker();

    expect(heading()).toBe('Fri, Dec 11');
    await tap(pickerButton(dialog()!, 'OK'));
    expect(fixture.componentInstance.value()).toBe('2026-12-11');
  });

  it('opens a value before the earliest day (a Visit that is over) on the month of the earliest day, a day reachable', async () => {
    await render((host) => host.value.set('2026-10-15'));

    await openPicker();

    expect(shownMonth(calendar())).toBe('December 2026');
    const reachable = dayButtons(calendar()).filter(
      (button) => button.getAttribute('tabindex') === '0' && !button.disabled,
    );
    expect(reachable).toHaveLength(1);
    expect(reachable[0].getAttribute('aria-label')).toMatch(/^December 9\b/);
  });

  it('makes the days before the earliest one inactive, Nov 29 and 30 too, and ‹ inactive on its month', async () => {
    await render();
    await openPicker();

    for (const day of [1, 2, 3, 4, 5, 6, 7, 8]) {
      expect(dayButton(calendar(), 12, day)!.disabled, `Dec ${day}`).toBe(true);
    }
    expect(dayButton(calendar(), 11, 29)!.disabled).toBe(true);
    expect(dayButton(calendar(), 11, 30)!.disabled).toBe(true);
    expect(dayButton(calendar(), 12, 9)!.disabled).toBe(false);
    expect(dayButton(calendar(), 1, 2)!.disabled).toBe(false);
    expect(monthButton(calendar(), 'previous').getAttribute('aria-disabled')).toBe('true');
    expect(calendar().min).toBe('2026-12-09');
  });

  it('chooses nothing on a tap on a past day', async () => {
    await render();
    await openPicker();

    await tap(dayButton(calendar(), 12, 5)!);
    await tap(pickerButton(dialog()!, 'OK'));

    expect(fixture.componentInstance.value()).toBe('2026-12-12');
  });

  it("rings the Provider's today, not the phone's", async () => {
    await render((host) => host.today.set('2026-12-20'));
    await openPicker();

    expect(calendar().today).toBe('2026-12-20');
    expect(dayButton(calendar(), 12, 20)!.getAttribute('part')).toContain('today');
    expect(dayButton(calendar(), 12, 20)!.getAttribute('aria-current')).toBe('date');
  });

  it('only moves the choice on a tap on a day, and OK writes it and gives the focus back to the field', async () => {
    await render();
    await openPicker();

    await tap(dayButton(calendar(), 12, 15)!);

    expect(heading()).toBe('Tue, Dec 15');
    expect(fixture.componentInstance.value()).toBe('2026-12-12');

    await tap(pickerButton(dialog()!, 'OK'));

    expect(fixture.componentInstance.value()).toBe('2026-12-15');
    expect(dialog()).toBeNull();
    expect(field().textContent?.trim()).toBe('12/15/2026');
    expect(document.activeElement).toBe(field());
  });

  it('turns to January with ›, where ‹ is active, and picks a day there', async () => {
    await render();
    await openPicker();

    await tap(monthButton(calendar(), 'next'));

    expect(shownMonth(calendar())).toBe('January 2027');
    expect(monthButton(calendar(), 'previous').getAttribute('aria-disabled')).toBeNull();

    await tap(dayButton(calendar(), 1, 4)!);
    await tap(pickerButton(dialog()!, 'OK'));

    expect(fixture.componentInstance.value()).toBe('2027-01-04');
  });

  it('picks a day through pickDate, as the Visit sheet specs do', async () => {
    await render();

    await pickDate(root(), 'Date', '2027-03-01', settle);

    expect(fixture.componentInstance.value()).toBe('2027-03-01');
  });

  for (const [how, close] of [
    ['Cancel', () => pickerButton(dialog()!, 'Cancel').click()],
    [
      'Esc',
      () =>
        calendar().dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        ),
    ],
    ['the scrim', () => root().querySelector<HTMLElement>('.scrim')!.click()],
  ] as const) {
    it(`keeps the value on ${how}, closes and gives the focus back to the field`, async () => {
      await render();
      await openPicker();
      await tap(dayButton(calendar(), 12, 15)!);

      close();
      await settle();

      expect(fixture.componentInstance.value()).toBe('2026-12-12');
      expect(dialog()).toBeNull();
      expect(document.activeElement).toBe(field());
    });
  }

  it('closes on cancelPicker (Back) and says whether there was a dialog', async () => {
    await render();
    const control = fixture.debugElement.children
      .map((child) => child.componentInstance as unknown)
      .find((instance): instance is DateField => instance instanceof DateField)!;
    expect(control.cancelPicker()).toBe(false);

    await openPicker();
    expect(control.cancelPicker()).toBe(true);
    await settle();

    expect(dialog()).toBeNull();
    expect(fixture.componentInstance.value()).toBe('2026-12-12');
  });

  it('opens nothing while read-only', async () => {
    await render((host) => host.readonly.set(true));

    await openPicker();

    expect(field().getAttribute('aria-disabled')).toBe('true');
    expect(dialog()).toBeNull();
  });

  it('is red and described by the error only when the page shows one', async () => {
    await render();
    expect(field().getAttribute('aria-invalid')).toBeNull();
    expect(field().getAttribute('aria-describedby')).toBeNull();

    fixture.componentInstance.showError.set(true);
    await settle();

    expect(field().getAttribute('aria-invalid')).toBe('true');
    expect(field().getAttribute('aria-describedby')).toBe('date-error');
  });
});
