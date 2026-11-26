import { ChangeDetectionStrategy, Component, LOCALE_ID, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormField, disabled, form, readonly } from '@angular/forms/signals';
import { FieldError } from '../field-error/field-error';
import { MoneyField } from './money-field';

const PRICE_ERROR = 'Enter the unit price.';

/** A host like the Add new item form: a label, the field, the helper text and the errors under it. */
@Component({
  imports: [FieldError, FormField, MoneyField],
  template: `
    <label for="price">Unit price</label>
    <app-money-field
      [formField]="form.price"
      inputId="price"
      hintId="price-hint"
      errorId="price-error"
      [errorShown]="errorShown()"
    />
    <p id="price-hint">The price your customer pays.</p>
    @if (errorShown()) {
      <app-field-error errorId="price-error" [messages]="errors" />
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly model = signal<{ price: number | null }>({ price: null });
  readonly locked = signal(false);
  readonly off = signal(false);
  readonly errorShown = signal(false);
  readonly errors = [PRICE_ERROR];
  readonly form = form(this.model, (path) => {
    readonly(path.price, () => this.locked());
    disabled(path.price, () => this.off());
  });
}

/** A host like the Edit item form: the price is in the model before the field first renders. */
@Component({
  imports: [FormField, MoneyField],
  template: `<app-money-field [formField]="form.price" inputId="price" />`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class PricedHost {
  readonly model = signal<{ price: number | null }>({ price: 80 });
  readonly form = form(this.model);
}

/** A host with no helper text, as a page may have. */
@Component({
  imports: [FieldError, FormField, MoneyField],
  template: `
    <app-money-field
      [formField]="form.price"
      inputId="price"
      errorId="price-error"
      [errorShown]="errorShown()"
    />
    @if (errorShown()) {
      <app-field-error errorId="price-error" [messages]="errors" />
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class NoHintHost {
  readonly model = signal<{ price: number | null }>({ price: null });
  readonly errorShown = signal(false);
  readonly errors = [PRICE_ERROR];
  readonly form = form(this.model);
}

describe('MoneyField', () => {
  let fixture: ComponentFixture<unknown>;
  let host: Host;

  beforeEach(async () => {
    const hostFixture = TestBed.createComponent(Host);
    fixture = hostFixture;
    host = hostFixture.componentInstance;
    await fixture.whenStable();
  });

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function field(): HTMLInputElement {
    const element = root().querySelector<HTMLInputElement>('app-money-field input');
    if (element === null) {
      throw new Error('app-money-field renders no <input>');
    }
    return element;
  }

  function price(): number | null {
    return host.model().price;
  }

  function caret(): [number | null, number | null] {
    return [field().selectionStart, field().selectionEnd];
  }

  function moveCaret(position: number): void {
    field().setSelectionRange(position, position);
  }

  function selectAll(): void {
    field().setSelectionRange(0, field().value.length);
  }

  async function setPrice(value: number | null) {
    host.model.set({ price: value });
    await fixture.whenStable();
  }

  /**
   * What the browser does for a key, a paste, a drop, an autocorrection or a deletion: `beforeinput` while the old
   * text and selection are still in place, then the new text and the caret, then `input` with its `inputType`; then
   * the page renders, as between two real events (Design Note 2.4-T3a, decision 3; 2.4-T3b review).
   */
  async function change(text: string, position = text.length, inputType = 'insertText') {
    field().dispatchEvent(
      new InputEvent('beforeinput', { bubbles: true, cancelable: true, inputType }),
    );
    field().value = text;
    field().setSelectionRange(position, position);
    field().dispatchEvent(new InputEvent('input', { bubbles: true, inputType }));
    await fixture.whenStable();
  }

  /** Types each character over the selection (or at the caret), one `input` event per key. */
  async function type(keys: string) {
    for (const key of keys) {
      const text = field().value;
      const start = field().selectionStart ?? text.length;
      const end = field().selectionEnd ?? start;
      await change(text.slice(0, start) + key + text.slice(end), start + 1);
    }
  }

  /**
   * A paste: the `paste` event with the clipboard text; unless the field cancels it, the browser puts the text in over
   * the selection and sends `input`. The tests check only what the field shows and the form value, so the field may
   * either cancel a paste or let the browser insert it and then refuse the change.
   */
  async function paste(pasted: string) {
    const event = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'clipboardData', { value: { getData: () => pasted } });
    field().dispatchEvent(event);
    if (!event.defaultPrevented) {
      const text = field().value;
      const start = field().selectionStart ?? text.length;
      const end = field().selectionEnd ?? start;
      await change(
        text.slice(0, start) + pasted + text.slice(end),
        start + pasted.length,
        'insertFromPaste',
      );
    }
    await fixture.whenStable();
  }

  async function leave() {
    field().dispatchEvent(new Event('blur'));
    await fixture.whenStable();
  }

  describe('ignored keystrokes', () => {
    it.each([
      ['12', 'a', 'a letter'],
      ['12', '-', 'a minus sign'],
      ['12.5', '.', 'a second decimal point'],
      ['12.55', '1', 'a third decimal place'],
      ['999999', '9', 'a digit that makes the value above 999,999.99'],
      ['100000', '0', 'a digit that makes the value 1,000,000'],
    ])('after %j, ignores %j (%s): the text, the caret and the value stay', async (start, key) => {
      await type(start);
      const text = field().value;
      const before = caret();
      const value = price();

      await type(key);

      expect(field().value).toBe(text);
      expect(caret()).toEqual(before);
      expect(price()).toBe(value);
    });

    it('puts the caret back where it was for a key typed in the middle: "1,|234" and "a"', async () => {
      await type('1234');
      moveCaret(2);

      await type('a');

      expect(field().value).toBe('1,234');
      expect(caret()).toEqual([2, 2]);
      expect(price()).toBe(1234);
    });

    it('puts the caret back for a minus typed at the start', async () => {
      await type('1234');
      moveCaret(0);

      await type('-');

      expect(field().value).toBe('1,234');
      expect(caret()).toEqual([0, 0]);
    });

    it('puts the caret back for a third decimal typed before the others: "12.|55"', async () => {
      await type('12.55');
      moveCaret(3);

      await type('1');

      expect(field().value).toBe('12.55');
      expect(caret()).toEqual([3, 3]);
      expect(price()).toBe(12.55);
    });

    it('does not mark the form as changed', async () => {
      await setPrice(12);

      moveCaret(field().value.length);
      await type('1');

      expect(field().value).toBe('12.00');
      expect(host.form.price().dirty()).toBe(false);
    });

    it('puts the caret back after a refused Delete: "999,999|.99"', async () => {
      await type('999999.99');
      moveCaret(7);

      // Delete removes the point: 99,999,999 is above the maximum.
      await change('999,99999', 7, 'deleteContentForward');

      expect(field().value).toBe('999,999.99');
      expect(caret()).toEqual([7, 7]);
      expect(price()).toBe(999999.99);
    });

    it('refuses a deletion that makes the value too large: Backspace after the point of "100,000.5"', async () => {
      await type('100000.5');
      moveCaret(8);

      await change('100,0005', 7, 'deleteContentBackward');

      expect(field().value).toBe('100,000.5');
      expect(caret()).toEqual([8, 8]);
      expect(price()).toBe(100000.5);
    });

    it('puts the caret back after a refused change of several characters in the middle: "1,2|34"', async () => {
      await type('1234');
      moveCaret(3);

      await change('1,2abc34', 6, 'insertReplacementText');
      expect(field().value).toBe('1,234');
      expect(caret()).toEqual([3, 3]);

      await paste('abc');
      expect(field().value).toBe('1,234');
      expect(caret()).toEqual([3, 3]);
    });

    it.each([
      ['twelve', 'insertReplacementText', 'an autocorrected word'],
      ['121,234.5', 'insertFromDrop', 'a dropped formatted amount, like a paste'],
    ])('ignores %j (%s), and puts the caret back', async (text, inputType) => {
      await type('12');

      await change(text, text.length, inputType);

      expect(field().value).toBe('12');
      expect(caret()).toEqual([2, 2]);
      expect(price()).toBe(12);
    });
  });

  describe('accepted input', () => {
    it('takes digits and one decimal point, shows separators and gives the form a number', async () => {
      await type('1234.5');

      expect(field().value).toBe('1,234.5');
      expect(price()).toBe(1234.5);
    });

    it('accepts the largest amount, 999,999.99', async () => {
      await type('999999.99');

      expect(field().value).toBe('999,999.99');
      expect(price()).toBe(999999.99);
    });

    it('accepts 0', async () => {
      await type('0');

      expect(field().value).toBe('0');
      expect(price()).toBe(0);
    });

    it('can be emptied, and the form value is then null', async () => {
      await type('12');

      await change('', 0, 'deleteContentBackward');

      expect(field().value).toBe('');
      expect(price()).toBeNull();
    });

    it.each(['12.0', '12.05', '80.50', '0.0'])(
      'keeps zeros after the decimal point while typing: %j',
      async (typed) => {
        await type(typed);

        expect(field().value).toBe(typed);
        expect(price()).toBe(Number(typed));
      },
    );

    it('accepts a leading decimal point: ".5" stays ".5" while typing', async () => {
      await type('.5');

      expect(field().value).toBe('.5');
      expect(price()).toBe(0.5);
    });

    it('drops leading zeros at each key: "0", "00", "007" show "0", "0", "7"', async () => {
      await type('0');
      expect(field().value).toBe('0');

      await type('0');
      expect(field().value).toBe('0');
      expect(price()).toBe(0);

      await type('7');
      expect(field().value).toBe('7');
      expect(caret()).toEqual([1, 1]);
      expect(price()).toBe(7);
    });

    it('drops the leading zero when a digit follows it: "0" and "5" show "5", and "0.5" stays', async () => {
      await type('05');
      expect(field().value).toBe('5');

      await change('', 0, 'deleteContentBackward');
      await type('0.5');
      expect(field().value).toBe('0.5');
      expect(price()).toBe(0.5);
    });

    it('replaces a selected price with what is typed', async () => {
      await setPrice(1234.5);
      selectAll();

      await type('9');

      expect(field().value).toBe('9');
      expect(caret()).toEqual([1, 1]);
      expect(price()).toBe(9);
    });

    it('ignores a letter typed over a selected price', async () => {
      await setPrice(1234.5);
      selectAll();

      await type('a');

      expect(field().value).toBe('1,234.50');
      expect(price()).toBe(1234.5);
    });
  });

  /**
   * A phone whose region uses a decimal comma (Ukraine: "1 234 567,89") has only "," on the decimal keypad; each key
   * comes as `beforeinput` and `input` with `insertText` (#292).
   */
  describe('a decimal comma', () => {
    it('is taken as the decimal point: "12", "," and "49" show "12.49", and the value is 12.49', async () => {
      await type('12,');
      expect(field().value).toBe('12.');
      expect(caret()).toEqual([3, 3]);
      expect(price()).toBe(12);

      await type('49');
      expect(field().value).toBe('12.49');
      expect(price()).toBe(12.49);

      await leave();
      expect(field().value).toBe('12.49');
      expect(price()).toBe(12.49);
    });

    it('in an empty field behaves as a typed ".": shows ".", the value stays null, and leaving empties it', async () => {
      await type(',');
      expect(field().value).toBe('.');
      expect(price()).toBeNull();

      await type('5');
      expect(field().value).toBe('.5');
      expect(price()).toBe(0.5);

      await change('', 0, 'deleteContentBackward');
      await type(',');
      await leave();
      expect(field().value).toBe('');
      expect(price()).toBeNull();
    });

    it.each([
      ['12.5', 4, 'at the end'],
      ['12.5', 1, 'before the point'],
    ])(
      'is ignored when %j already has a point (%s), as a second "." is',
      async (start, position) => {
        await type(start);
        moveCaret(position);

        await type(',');

        expect(field().value).toBe(start);
        expect(caret()).toEqual([position, position]);
        expect(price()).toBe(Number(start));
      },
    );

    it('never turns the separators into the point: "1234" shows "1,234", and "," gives "1,234."', async () => {
      await type('1234');
      expect(field().value).toBe('1,234');

      await type(',');

      expect(field().value).toBe('1,234.');
      expect(caret()).toEqual([6, 6]);
      expect(price()).toBe(1234);

      await type('5');
      expect(field().value).toBe('1,234.5');
      expect(price()).toBe(1234.5);
    });

    it('typed in the middle works as a typed ".": "1,2|34" and "," give "12.|34"', async () => {
      await type('1234');
      moveCaret(3);

      await type(',');

      expect(field().value).toBe('12.34');
      expect(caret()).toEqual([3, 3]);
      expect(price()).toBe(12.34);
    });

    it('is ignored when it would give a third decimal place: "12|,345" and ","', async () => {
      await type('12345');
      moveCaret(2);

      await type(',');

      expect(field().value).toBe('12,345');
      expect(caret()).toEqual([2, 2]);
      expect(price()).toBe(12345);
    });

    it('replaces a selected price, as a typed "." does', async () => {
      await setPrice(1234.5);
      selectAll();

      await type(',');

      expect(field().value).toBe('.');
      expect(price()).toBeNull();
    });

    it('keeps the US keypad as it is: "12.49" typed with "."', async () => {
      await type('12.49');

      expect(field().value).toBe('12.49');
      expect(price()).toBe(12.49);
    });

    it.each(['12,49', '1,234.50'])(
      'does not change a pasted amount with a comma: %j is still ignored',
      async (pasted) => {
        await type('12');

        await paste(pasted);

        expect(field().value).toBe('12');
        expect(price()).toBe(12);
      },
    );
  });

  describe('paste', () => {
    it('lets "1234.5" through and shows it with separators', async () => {
      await paste('1234.5');

      expect(field().value).toBe('1,234.5');
      expect(price()).toBe(1234.5);
    });

    it('replaces a selected price with the pasted amount', async () => {
      await setPrice(80);
      selectAll();

      await paste('1234.5');

      expect(field().value).toBe('1,234.5');
      expect(price()).toBe(1234.5);
    });

    it.each(['abc', '-5', '$1,234.50', '1,234.5'])(
      'ignores a paste of %j: the text and the value stay',
      async (pasted) => {
        await type('12');

        await paste(pasted);

        expect(field().value).toBe('12');
        expect(price()).toBe(12);
      },
    );

    it('keeps the selection when a paste over it is refused', async () => {
      await type('1234');
      selectAll();

      await paste('abc');

      expect(field().value).toBe('1,234');
      expect(caret()).toEqual([0, 5]);
      expect(price()).toBe(1234);
    });

    it('ignores a formatted amount pasted over a selected price, even where the commas line up', async () => {
      await type('1234');
      selectAll();
      await paste('9,234');
      expect(field().value).toBe('1,234');
      expect(price()).toBe(1234);

      await setPrice(1234.5);
      selectAll();
      await paste('1,234.5');
      expect(field().value).toBe('1,234.50');
      expect(price()).toBe(1234.5);
    });

    it.each([
      ['12', '1234567', 'above 999,999.99'],
      ['12', '.234', 'a third decimal place'],
      ['12.3', '.5', 'a second decimal point'],
      ['999999', '9', 'above 999,999.99 with the text already there'],
    ])(
      'after %j, ignores a paste of %j that has only digits and a point but gives %s',
      async (start, pasted) => {
        await type(start);
        const text = field().value;
        const value = price();

        await paste(pasted);

        expect(field().value).toBe(text);
        expect(price()).toBe(value);
      },
    );
  });

  describe('caret and separators', () => {
    it('keeps the caret after the typed character when a separator is added', async () => {
      await type('100');
      moveCaret(1);

      await type('2');

      expect(field().value).toBe('1,200');
      expect(caret()).toEqual([3, 3]);
      expect(price()).toBe(1200);
    });

    it('keeps the caret in place when deleting a digit removes a separator: "1,2|34" becomes "1|34"', async () => {
      await type('1234');

      // Backspace after the "2": the browser removes it.
      await change('1,34', 2, 'deleteContentBackward');

      expect(field().value).toBe('134');
      expect(caret()).toEqual([1, 1]);
      expect(price()).toBe(134);
    });

    it('Backspace just after a separator deletes the digit before it: "1,|234" becomes "234"', async () => {
      await type('1234');
      expect(field().value).toBe('1,234');

      // The browser removes only the comma; the caret was after it.
      await change('1234', 1, 'deleteContentBackward');

      expect(field().value).toBe('234');
      expect(caret()).toEqual([0, 0]);
      expect(price()).toBe(234);
    });

    it('Backspace after a separator with two digits before it: "12,|345" becomes "1,|345"', async () => {
      await type('12345');
      expect(field().value).toBe('12,345');

      await change('12345', 2, 'deleteContentBackward');

      expect(field().value).toBe('1,345');
      expect(caret()).toEqual([1, 1]);
      expect(price()).toBe(1345);
    });

    it('Backspace after a separator that leaves a leading zero drops it: "1,|034" becomes "34"', async () => {
      await type('1034');
      expect(field().value).toBe('1,034');

      await change('1034', 1, 'deleteContentBackward');

      expect(field().value).toBe('34');
      expect(caret()).toEqual([0, 0]);
      expect(price()).toBe(34);
    });

    it('Backspace on a selected separator deletes only the separator, which comes back', async () => {
      await type('1234');
      field().setSelectionRange(1, 2);

      await change('1234', 1, 'deleteContentBackward');

      expect(field().value).toBe('1,234');
      expect(caret()).toEqual([1, 1]);
      expect(price()).toBe(1234);
    });

    it('puts the caret after dropped digits, which the browser leaves selected', async () => {
      await type('12');

      field().dispatchEvent(
        new InputEvent('beforeinput', {
          bubbles: true,
          cancelable: true,
          inputType: 'insertFromDrop',
        }),
      );
      field().value = '1234';
      field().setSelectionRange(2, 4);
      field().dispatchEvent(
        new InputEvent('input', { bubbles: true, inputType: 'insertFromDrop' }),
      );
      await fixture.whenStable();

      expect(field().value).toBe('1,234');
      expect(caret()).toEqual([5, 5]);
      expect(price()).toBe(1234);
    });

    it('Delete just before a separator deletes the digit after it: "1|,234" becomes "134"', async () => {
      await type('1234');
      expect(field().value).toBe('1,234');

      // The browser removes only the comma; the caret was before it.
      await change('1234', 1, 'deleteContentForward');

      expect(field().value).toBe('134');
      expect(caret()).toEqual([1, 1]);
      expect(price()).toBe(134);
    });
  });

  describe('leaving the field', () => {
    it.each([
      ['80', '80.00', 80],
      ['80.5', '80.50', 80.5],
      ['80.25', '80.25', 80.25],
      ['0', '0.00', 0],
      ['1234.5', '1,234.50', 1234.5],
      ['.5', '0.50', 0.5],
      ['80.', '80.00', 80],
      ['999999.99', '999,999.99', 999999.99],
    ])('completes %j to %j, and the value stays %j', async (typed, shown, value) => {
      await type(typed);

      await leave();

      expect(field().value).toBe(shown);
      expect(price()).toBe(value);
    });

    it('empties the field when only "." was typed, and the value stays null', async () => {
      await type('.');

      await leave();

      expect(field().value).toBe('');
      expect(price()).toBeNull();
    });

    it('leaves an empty field empty', async () => {
      await leave();

      expect(field().value).toBe('');
      expect(price()).toBeNull();
    });

    it('marks the field as touched', async () => {
      expect(host.form.price().touched()).toBe(false);

      await leave();

      expect(host.form.price().touched()).toBe(true);
    });
  });

  describe('look and keypad', () => {
    it('shows "$" before the input, hidden from screen readers, and asks for the decimal keypad', () => {
      const prefix = Array.from(root().querySelectorAll('app-money-field *')).find(
        (element) => element.children.length === 0 && element.textContent?.trim() === '$',
      );

      expect(prefix).toBeDefined();
      expect(prefix!.getAttribute('aria-hidden')).toBe('true');
      expect(
        prefix!.compareDocumentPosition(field()) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(field().type).toBe('text');
      expect(field().getAttribute('inputmode')).toBe('decimal');
    });

    it('uses US separators even when the app runs with another locale', async () => {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({ providers: [{ provide: LOCALE_ID, useValue: 'de-DE' }] });
      const hostFixture = TestBed.createComponent(Host);
      fixture = hostFixture;
      host = hostFixture.componentInstance;
      await fixture.whenStable();

      await setPrice(1234.5);

      expect(field().value).toBe('1,234.50');
    });
  });

  describe('accessibility', () => {
    it('renders the input with the given id, so the label works', () => {
      expect(field().id).toBe('price');
      expect(root().querySelector('label[for="price"]')).not.toBeNull();
    });

    it('points to the helper text, and to the error while the page shows it', async () => {
      expect(field().getAttribute('aria-describedby')).toBe('price-hint');
      expect(field().getAttribute('aria-invalid')).toBeNull();

      host.errorShown.set(true);
      await fixture.whenStable();

      expect(field().getAttribute('aria-describedby')).toBe('price-hint price-error');
      expect(field().getAttribute('aria-invalid')).toBe('true');
      // What a screen reader reads with the field: the error from app-field-error.
      const error = document.getElementById('price-error');
      expect(error?.textContent).toContain(PRICE_ERROR);
    });

    it('without a helper text, points to nothing, and only to the error while it is shown', async () => {
      const noHint = TestBed.createComponent(NoHintHost);
      fixture = noHint;
      await fixture.whenStable();

      expect(field().getAttribute('aria-describedby')).toBeNull();

      noHint.componentInstance.errorShown.set(true);
      await fixture.whenStable();

      expect(field().getAttribute('aria-describedby')).toBe('price-error');
    });
  });

  describe('with Signal Forms', () => {
    it('shows a price that is in the model before the field first renders', async () => {
      const priced = TestBed.createComponent(PricedHost);
      fixture = priced;
      await fixture.whenStable();

      expect(field().value).toBe('80.00');
    });

    it('shows a value set in the model with separators and 2 decimal places', async () => {
      await setPrice(1234.5);
      expect(field().value).toBe('1,234.50');

      await setPrice(null);
      expect(field().value).toBe('');
    });

    it('shows a value set in the model after the Provider typed, as a form reset does', async () => {
      await type('12');

      await setPrice(null);
      expect(field().value).toBe('');

      await type('7');
      await setPrice(1234.5);
      expect(field().value).toBe('1,234.50');
    });

    it('edits a loaded price: Backspace on "1,234.50" gives "1,234.5", and a third decimal is ignored', async () => {
      await setPrice(1234.5);

      await change('1,234.5', 7, 'deleteContentBackward');
      expect(field().value).toBe('1,234.5');
      expect(price()).toBe(1234.5);

      await setPrice(80);
      moveCaret(field().value.length);
      await type('5');
      expect(field().value).toBe('80.00');
      expect(price()).toBe(80);
    });

    it('is read-only and disabled while the form says so, and not after', async () => {
      host.locked.set(true);
      await fixture.whenStable();
      expect(field().readOnly).toBe(true);

      host.locked.set(false);
      host.off.set(true);
      await fixture.whenStable();
      expect(field().readOnly).toBe(false);
      expect(field().disabled).toBe(true);

      host.off.set(false);
      await fixture.whenStable();
      expect(field().disabled).toBe(false);
    });

    it('is focused by focusBoundControl()', async () => {
      host.form.price().focusBoundControl();

      expect(document.activeElement).toBe(field());
    });
  });
});
