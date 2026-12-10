import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { fieldValue, pickerButton, pickerField } from '../picker-dialog/picker-dialog.testing';
import { TimeField } from './time-field';
import { pickTime, stubWheelLayout, wheel, wheelOption, wheelValue } from './time-field.testing';

@Component({
  imports: [TimeField],
  template: `
    <label id="end-label" for="end">End time <span aria-hidden="true">*</span></label>
    <app-time-field
      inputId="end"
      labelId="end-label"
      [(value)]="value"
      [after]="after()"
      [readonly]="readonly()"
      [required]="true"
      [showError]="showError()"
      [describedBy]="showError() ? 'end-error' : null"
    />
    <p id="end-error">Choose an end time.</p>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly value = signal('18:13');
  readonly after = signal('');
  readonly readonly = signal(false);
  readonly showError = signal(false);
}

/* The time field (BUG-014): "6:13 PM" on every phone, and our time dialog with the Hour, Minute and AM or PM wheels. */
describe('TimeField', () => {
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
    return pickerField(root(), 'End time');
  }

  function dialog(): HTMLElement | null {
    return root().querySelector('[role="dialog"]');
  }

  async function openPicker(): Promise<void> {
    field().click();
    await settle();
  }

  /** What the three wheels show in their middle rows: "6 : 13 PM". */
  function wheels(): string {
    const shown = dialog()!;
    return `${wheelValue(wheel(shown, 'Hour'))} : ${wheelValue(wheel(shown, 'Minute'))} ${wheelValue(wheel(shown, 'AM or PM'))}`;
  }

  async function press(list: HTMLElement, key: string): Promise<KeyboardEvent> {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    list.dispatchEvent(event);
    await settle();
    return event;
  }

  it('shows the time as "6:13 PM", named by its label and the time', async () => {
    await render();

    expect(field().textContent?.trim()).toBe('6:13 PM');
    expect(fieldValue(field())).toBe('18:13');
    const label = field()
      .getAttribute('aria-labelledby')!
      .split(' ')
      .map((id) => document.getElementById(id)!.textContent!.replace(/\s+/g, ' ').trim())
      .join(' ');
    expect(label).toBe('End time * required 6:13 PM');
  });

  it('shows the grey hint "Choose time" while empty', async () => {
    await render((host) => host.value.set(''));

    const text = field().querySelector('.hint');
    expect(text?.textContent?.trim()).toBe('Choose time');
  });

  it('opens "Select time" with three named wheels on the value, the Hour wheel focused', async () => {
    await render();

    await openPicker();

    const shown = dialog()!;
    expect(document.getElementById(shown.getAttribute('aria-labelledby')!)?.textContent).toBe(
      'Select time',
    );
    expect(wheels()).toBe('6 : 13 PM');
    expect(document.activeElement).toBe(wheel(shown, 'Hour'));
    expect(wheel(shown, 'Hour').querySelectorAll('[role="option"]')).toHaveLength(12);
    expect(wheel(shown, 'Minute').querySelectorAll('[role="option"]')).toHaveLength(60);
    expect(wheel(shown, 'AM or PM').querySelectorAll('[role="option"]')).toHaveLength(2);
    const hour = wheel(shown, 'Hour');
    expect(
      document.getElementById(hour.getAttribute('aria-activedescendant')!)?.textContent?.trim(),
    ).toBe('6');
  });

  it('opens an empty field on 8:00 AM with no Start time', async () => {
    await render((host) => host.value.set(''));

    await openPicker();

    expect(wheels()).toBe('8 : 00 AM');
  });

  it('opens an empty End time one hour after the Start time, past midnight too', async () => {
    await render((host) => {
      host.value.set('');
      host.after.set('23:30');
    });

    await openPicker();

    expect(wheels()).toBe('12 : 30 AM');
  });

  it('writes HH:mm on OK after taps on the rows, and gives the focus back to the field', async () => {
    await render();
    await openPicker();

    for (const [name, text] of [
      ['Hour', '7'],
      ['Minute', '05'],
      ['AM or PM', 'AM'],
    ]) {
      wheelOption(wheel(dialog()!, name), text).click();
      await settle();
    }
    expect(wheels()).toBe('7 : 05 AM');
    expect(fixture.componentInstance.value()).toBe('18:13');

    pickerButton(dialog()!, 'OK').click();
    await settle();

    expect(fixture.componentInstance.value()).toBe('07:05');
    expect(field().textContent?.trim()).toBe('7:05 AM');
    expect(dialog()).toBeNull();
    expect(document.activeElement).toBe(field());
  });

  it('writes 12 AM as 00:00 and 12 PM as 12:00', async () => {
    await render();

    await pickTime(root(), 'End time', '00:00', settle);
    expect(fixture.componentInstance.value()).toBe('00:00');
    expect(field().textContent?.trim()).toBe('12:00 AM');

    await pickTime(root(), 'End time', '12:00', settle);
    expect(fixture.componentInstance.value()).toBe('12:00');
    expect(field().textContent?.trim()).toBe('12:00 PM');
  });

  describe('laid out as on a phone', () => {
    let restore: () => void = () => undefined;

    afterEach(() => restore());

    it('keeps the value on OK when no wheel was touched', async () => {
      ({ restore } = stubWheelLayout());
      await render();
      await openPicker();

      pickerButton(dialog()!, 'OK').click();
      await settle();

      expect(fixture.componentInstance.value()).toBe('18:13');
    });

    it('writes the tapped value on OK right after the tap, while the wheel is still scrolling to it', async () => {
      ({ restore } = stubWheelLayout(44, { smoothLands: false }));
      await render();
      await openPicker();

      wheelOption(wheel(dialog()!, 'Hour'), '9').click();
      wheelOption(wheel(dialog()!, 'Minute'), '40').click();
      pickerButton(dialog()!, 'OK').click();
      await settle();

      expect(fixture.componentInstance.value()).toBe('21:40');
    });
  });

  it('keeps the value on Cancel and on Esc', async () => {
    await render();
    await openPicker();
    wheelOption(wheel(dialog()!, 'Hour'), '9').click();
    await settle();

    pickerButton(dialog()!, 'Cancel').click();
    await settle();
    expect(fixture.componentInstance.value()).toBe('18:13');
    expect(dialog()).toBeNull();
    expect(document.activeElement).toBe(field());

    await openPicker();
    await press(wheel(dialog()!, 'Hour'), 'Escape');
    expect(fixture.componentInstance.value()).toBe('18:13');
    expect(dialog()).toBeNull();
  });

  it('moves a wheel with the keys: round past 59 and 12, by 5 with Page Up and Page Down, to the ends with Home and End', async () => {
    await render((host) => host.value.set('12:59'));
    await openPicker();
    const minute = wheel(dialog()!, 'Minute');
    const hour = wheel(dialog()!, 'Hour');

    expect((await press(minute, 'ArrowDown')).defaultPrevented).toBe(true);
    expect(wheels()).toBe('12 : 00 PM');
    await press(minute, 'ArrowUp');
    expect(wheels()).toBe('12 : 59 PM');
    await press(minute, 'PageDown');
    expect(wheels()).toBe('12 : 04 PM');
    await press(minute, 'PageUp');
    expect(wheels()).toBe('12 : 59 PM');
    await press(minute, 'Home');
    expect(wheels()).toBe('12 : 00 PM');
    await press(minute, 'End');
    expect(wheels()).toBe('12 : 59 PM');
    await press(hour, 'ArrowDown');
    expect(wheels()).toBe('1 : 59 PM');
  });

  it('stops the AM or PM wheel at its ends', async () => {
    await render();
    await openPicker();
    const period = wheel(dialog()!, 'AM or PM');

    await press(period, 'ArrowDown');
    expect(wheelValue(period)).toBe('PM');
    await press(period, 'ArrowUp');
    await press(period, 'ArrowUp');
    expect(wheelValue(period)).toBe('AM');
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

    fixture.componentInstance.showError.set(true);
    await settle();

    expect(field().getAttribute('aria-invalid')).toBe('true');
    expect(field().getAttribute('aria-describedby')).toBe('end-error');
  });
});
