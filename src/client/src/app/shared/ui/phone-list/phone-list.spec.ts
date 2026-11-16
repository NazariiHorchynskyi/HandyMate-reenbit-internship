import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormRoot, form } from '@angular/forms/signals';
import { PhoneList, cutCountryCode } from './phone-list';

@Component({
  imports: [PhoneList, FormRoot],
  template: `
    <form [formRoot]="form">
      <app-phone-list
        [fields]="fields()"
        [errors]="errors()"
        [max]="max()"
        [requiredFirst]="requiredFirst()"
        [labels]="labels"
        idPrefix="t-phone"
        [autocomplete]="autocomplete()"
        [disabled]="disabled()"
        (add)="onAdd()"
        (remove)="onRemove($event)"
      />
    </form>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly model = signal<{ phones: string[] }>({ phones: [''] });
  readonly form = form(this.model);
  readonly max = signal(3);
  readonly requiredFirst = signal(false);
  readonly disabled = signal(false);
  readonly autocomplete = signal('tel-national');
  readonly errors = signal<string[][]>([]);
  readonly labels = ['Phone', 'Second phone', 'Third phone'];
  readonly added = signal(0);
  readonly removed = signal<number[]>([]);

  readonly fields = () => this.model().phones.map((_, index) => this.form.phones[index]);

  onAdd(): void {
    this.added.update((n) => n + 1);
    this.model.update((m) => ({ phones: [...m.phones, ''] }));
  }

  onRemove(index: number): void {
    this.removed.update((list) => [...list, index]);
    this.model.update((m) => ({ phones: m.phones.filter((_, i) => i !== index) }));
  }
}

describe('PhoneList', () => {
  let fixture: ComponentFixture<Host>;

  beforeEach(() => {
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  function host(): Host {
    return fixture.componentInstance;
  }

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function inputs(): HTMLInputElement[] {
    return [...root().querySelectorAll<HTMLInputElement>('input')];
  }

  function button(text: string): HTMLButtonElement | undefined {
    return [...root().querySelectorAll('button')].find((b) => b.textContent?.trim() === text);
  }

  async function settle(): Promise<void> {
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function paste(field: HTMLInputElement, text: string): Event {
    const event = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'clipboardData', { value: { getData: () => text } });
    field.dispatchEvent(event);
    return event;
  }

  it('draws one phone input with the keypad, a label, the ids from the prefix and the autofill hint, and writes what is typed to the field', async () => {
    expect(inputs()).toHaveLength(1);
    const field = inputs()[0];
    expect(field.id).toBe('t-phone-1');
    expect(field.type).toBe('tel');
    expect(field.getAttribute('inputmode')).toBe('tel');
    expect(root().querySelector('label[for="t-phone-1"]')?.textContent?.trim()).toBe('Phone');
    expect(field.getAttribute('autocomplete')).toBe('tel-national');
    expect(root().querySelector('label span[aria-hidden="true"]')).toBeNull();

    host().autocomplete.set('off');
    host().requiredFirst.set(true);
    await settle();
    expect(inputs()[0].getAttribute('autocomplete')).toBe('off');
    expect(root().querySelector('label span[aria-hidden="true"]')?.textContent).toBe('*');

    inputs()[0].value = '(555) 234-5678';
    inputs()[0].dispatchEvent(new Event('input'));
    await settle();
    expect(host().model().phones).toEqual(['(555) 234-5678']);
  });

  it('emits add and the new row takes the focus; later rows get a labelled Remove, the first none; + Add phone goes at max', async () => {
    expect(button('Remove')).toBeUndefined();

    button('+ Add phone')!.click();
    await settle();
    expect(host().added()).toBe(1);
    expect(inputs()).toHaveLength(2);
    expect(document.activeElement).toBe(inputs()[1]);

    button('+ Add phone')!.click();
    await settle();

    const removes = [...root().querySelectorAll('button')].filter(
      (b) => b.textContent?.trim() === 'Remove',
    );
    expect(removes.map((b) => b.getAttribute('aria-label'))).toEqual([
      'Remove second phone',
      'Remove third phone',
    ]);
    expect(inputs()).toHaveLength(3);
    expect(button('+ Add phone')).toBeUndefined();
  });

  it('emits remove with the index and the focus goes to + Add phone; Remove and + Add phone are disabled while the form is saving', async () => {
    button('+ Add phone')!.click();
    await settle();
    button('+ Add phone')!.click();
    await settle();

    button('Remove')!.click();
    await settle();

    expect(host().removed()).toEqual([1]);
    expect(inputs()).toHaveLength(2);
    expect(document.activeElement).toBe(button('+ Add phone'));

    host().disabled.set(true);
    await settle();

    expect(button('+ Add phone')!.disabled).toBe(true);
    expect(button('Remove')!.disabled).toBe(true);
  });

  it('shows the texts of a row under it, with aria-invalid and aria-describedby', async () => {
    button('+ Add phone')!.click();
    await settle();
    host().errors.set([[], ['Enter 10 digits.']]);
    await settle();

    expect(inputs()[0].getAttribute('aria-invalid')).toBeNull();
    expect(inputs()[0].getAttribute('aria-describedby')).toBeNull();
    expect(inputs()[1].getAttribute('aria-invalid')).toBe('true');
    expect(inputs()[1].getAttribute('aria-describedby')).toBe('t-phone-2-error');
    expect(root().querySelector('#t-phone-2-error')?.textContent?.trim()).toBe('Enter 10 digits.');
    expect(root().querySelectorAll('app-field-error')).toHaveLength(1);
  });

  describe('a pasted number', () => {
    it('loses a leading +1 and the space after it, and anything else is left to the browser', async () => {
      const event = paste(inputs()[0], '+1 (555) 234-5678');
      await settle();

      expect(event.defaultPrevented).toBe(true);
      expect(inputs()[0].value).toBe('(555) 234-5678');
      expect(host().model().phones).toEqual(['(555) 234-5678']);

      // No +1, or a 1 without the +: the browser pastes it.
      expect(paste(inputs()[0], '(555) 234-5678').defaultPrevented).toBe(false);
      expect(paste(inputs()[0], '1 555 234 5678').defaultPrevented).toBe(false);
    });

    it('is put in at the cursor, over a selection', async () => {
      const field = inputs()[0];
      field.value = 'abcdef';
      field.setSelectionRange(2, 4);

      paste(field, '+15552345678');
      await settle();

      expect(field.value).toBe('ab5552345678ef');
      expect(field.selectionStart).toBe(12);
    });

    it('changes nothing in a read-only or disabled input', async () => {
      const field = inputs()[0];
      for (const lock of ['readOnly', 'disabled'] as const) {
        field[lock] = true;
        const event = paste(field, '+1 (555) 234-5678');
        await settle();

        expect(event.defaultPrevented).toBe(false);
        expect(field.value).toBe('');
        expect(host().model().phones).toEqual(['']);
        field[lock] = false;
      }
    });
  });

  it('cutCountryCode cuts a leading +1 and nothing else', () => {
    for (const [pasted, expected] of [
      ['+1 (555) 234-5678', '(555) 234-5678'],
      ['  +1-555-234-5678 ', '-555-234-5678'],
      ['+15552345678', '5552345678'],
      ['5552345678', '5552345678'],
      ['(555) 234-5678', '(555) 234-5678'],
      ['+44 20 7946 0958', '+44 20 7946 0958'],
    ]) {
      expect(cutCountryCode(pasted)).toBe(expected);
    }
  });
});
