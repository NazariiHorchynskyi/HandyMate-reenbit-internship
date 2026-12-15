import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import type { Mock } from 'vitest';
import { ERROR_MESSAGES, SAVE_NETWORK_ERROR_MESSAGE } from '../../../api/error-messages';
import {
  AddExpenseRequest,
  ApiProblemDetailsCode,
  ExpenseResponse,
  SwaggerException,
} from '../../../api/generated/api-client';
import { discardDialog } from '../../../shared/ui/form-footer/form-footer.testing';
import { JobService } from '../job.service';
import { accessibleName, text, textOfIds } from '../jobs.testing';
import { ExpenseSheet } from './expense-sheet';

/*
 * The Add expense sheet (Design Note 6.1-T2; layouts `add_expense`, `add_expense_errors`, `add_expense_save_error`,
 * `add_expense_discard`), with the server stubbed at `JobService.addExpense`. Everything is found by role,
 * accessible name and visible text. The red border is `aria-invalid="true"` (the shared field style draws it; colours
 * are a manual check).
 */

const JOB_ID = 'job-1';

const NAME_HINT = 'What you paid for, like mulch or fuel.';
const AMOUNT_HINT = 'The amount you paid, including tax.';
const NAME_REQUIRED = ERROR_MESSAGES[ApiProblemDetailsCode.Expense_name_required];
const NAME_ONE_LINE = ERROR_MESSAGES[ApiProblemDetailsCode.Expense_name_one_line];
const NAME_TOO_LONG = ERROR_MESSAGES[ApiProblemDetailsCode.Expense_name_too_long];
const AMOUNT_ERROR = ERROR_MESSAGES[ApiProblemDetailsCode.Expense_amount_out_of_range];
const CHANGED = ERROR_MESSAGES[ApiProblemDetailsCode.Resource_changed_elsewhere];
const RATE_LIMITED = ERROR_MESSAGES[ApiProblemDetailsCode.Rate_limit_exceeded];

const ADDED: ExpenseResponse = { id: 'x-3', name: 'Dumpster rental', amount: 1240, version: 0 };

function problem(status: number, code: string, errors?: { field: string; code: string }[]) {
  return { type: 't', title: 'x', status, code, errors };
}

function validation(...errors: { field: string; code: string }[]) {
  return problem(400, ApiProblemDetailsCode.Validation_failed, errors);
}

const NO_SIGNAL = () => new SwaggerException('Network', 0, '', {}, null);

describe('ExpenseSheet', () => {
  let fixture: ComponentFixture<ExpenseSheet>;
  let addExpense: Mock<(jobId: string, body: AddExpenseRequest) => Observable<ExpenseResponse>>;
  let saved: ExpenseResponse[];
  let closed: number;
  let reloads: number;

  beforeEach(() => {
    addExpense = vi.fn(() => of(ADDED));
    TestBed.configureTestingModule({
      providers: [{ provide: JobService, useValue: { addExpense } }],
    });
  });

  async function create(): Promise<void> {
    fixture = TestBed.createComponent(ExpenseSheet);
    fixture.componentRef.setInput('jobId', JOB_ID);
    saved = [];
    closed = 0;
    reloads = 0;
    fixture.componentInstance.saved.subscribe((expense) => saved.push(expense));
    fixture.componentInstance.closed.subscribe(() => closed++);
    fixture.componentInstance.reloadRequested.subscribe(() => reloads++);
    fixture.detectChanges();
    await settle();
  }

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  async function settle(): Promise<void> {
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
  }

  /** Lets a promise chain started by an answer run to its end, then renders. */
  async function flush(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    await settle();
  }

  /** The sheet (`role="dialog"`), or a failed test that says it is missing. */
  function sheet(): HTMLElement {
    const found = root().querySelector<HTMLElement>('[role="dialog"]');
    if (found === null) {
      throw new Error('The Add expense sheet is not drawn');
    }
    return found;
  }

  function named(scope: ParentNode, name: string): HTMLButtonElement | null {
    return (
      [...scope.querySelectorAll<HTMLButtonElement>('button')].find(
        (candidate) => accessibleName(candidate) === name,
      ) ?? null
    );
  }

  function mustButton(scope: ParentNode, name: string): HTMLButtonElement {
    const found = named(scope, name);
    if (found === null) {
      throw new Error(`No "${name}" button`);
    }
    return found;
  }

  async function tap(scope: ParentNode, name: string): Promise<void> {
    mustButton(scope, name).click();
    await settle();
  }

  /** The field whose accessible name starts with `name` ("Expense name" or "Amount"). */
  function field(name: string): HTMLInputElement {
    const found = [...sheet().querySelectorAll<HTMLInputElement>('input, textarea')].find(
      (candidate) => accessibleName(candidate).startsWith(name),
    );
    if (found === undefined) {
      throw new Error(`No field "${name}"`);
    }
    return found;
  }

  const nameField = () => field('Expense name');
  const amountField = () => field('Amount');

  /** What a screen reader reads after the field's name: its hint, or its error in the hint's place. */
  function description(element: Element): string {
    return textOfIds(element.getAttribute('aria-describedby'));
  }

  async function typeName(value: string): Promise<void> {
    const input = nameField();
    input.value = value;
    input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
    await settle();
  }

  /** A paste into Expense name: the `paste` event, then (unless it is cancelled) the browser's insert. */
  async function pasteName(pasted: string): Promise<void> {
    const input = nameField();
    const event = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'clipboardData', { value: { getData: () => pasted } });
    input.dispatchEvent(event);
    if (!event.defaultPrevented) {
      input.value = input.value + pasted;
      input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertFromPaste' }));
    }
    await settle();
  }

  /** One change of the money field as the browser makes it: `beforeinput`, the new text, then `input`. */
  async function changeAmount(value: string): Promise<void> {
    const input = amountField();
    input.dispatchEvent(
      new InputEvent('beforeinput', { bubbles: true, cancelable: true, inputType: 'insertText' }),
    );
    input.value = value;
    input.setSelectionRange(value.length, value.length);
    input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
    await settle();
  }

  /** Types each key at the end of Amount, one change per key. */
  async function typeAmount(keys: string): Promise<void> {
    for (const key of keys) {
      await changeAmount(amountField().value + key);
    }
  }

  async function fillValid(): Promise<void> {
    await typeName('  Dumpster rental  ');
    await typeAmount('1240');
  }

  async function save(): Promise<void> {
    const submit = mustButton(sheet(), 'Save');
    submit.focus();
    submit.click();
    await settle();
    await flush();
  }

  /** The banner of the sheet, or `null`. */
  function banner(): HTMLElement | null {
    return sheet().querySelector<HTMLElement>('app-banner');
  }

  async function pressEscape(): Promise<void> {
    sheet().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await settle();
  }

  /** Cancel, ✕ and Esc: the three ways to close the sheet from inside it. */
  const CLOSE_WAYS: [string, () => Promise<void>][] = [
    ['Cancel', () => tap(sheet(), 'Cancel')],
    ['✕', () => tap(sheet(), 'Close')],
    ['Esc', () => pressEscape()],
  ];

  describe('opening', () => {
    it('shows a sheet titled "Add expense" with ✕, Expense name and Amount with their hints, and Cancel and Save', async () => {
      await create();

      expect(accessibleName(sheet())).toBe('Add expense');
      expect(text(sheet().querySelector('h2')!)).toBe('Add expense');
      expect(named(sheet(), 'Close')).not.toBeNull();

      expect(accessibleName(nameField())).toBe('Expense name *');
      expect(accessibleName(amountField())).toBe('Amount *');
      expect(
        nameField().compareDocumentPosition(amountField()) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(nameField().value).toBe('');
      expect(amountField().value).toBe('');
      expect(description(nameField())).toBe(NAME_HINT);
      expect(description(amountField())).toBe(AMOUNT_HINT);
      expect(nameField().getAttribute('aria-invalid')).not.toBe('true');
      expect(amountField().getAttribute('aria-invalid')).not.toBe('true');

      const cancel = mustButton(sheet(), 'Cancel');
      const submit = mustButton(sheet(), 'Save');
      expect(cancel.closest('app-form-footer')).not.toBeNull();
      expect(submit.closest('app-form-footer')).toBe(cancel.closest('app-form-footer'));
      expect(banner()).toBeNull();
    });

    it('has exactly two fields: no date, Visit, receipt photo or category', async () => {
      await create();

      expect(sheet().querySelectorAll('input, textarea, select')).toHaveLength(2);
    });

    it('Expense name is a one-line text input with no length limit, so typing and pasting are never cut off', async () => {
      await create();

      expect(nameField().tagName).toBe('INPUT');
      expect(nameField().type).toBe('text');
      expect(nameField().hasAttribute('maxlength')).toBe(false);
    });

    it('Amount is the shared money field: "$" and the decimal keypad', async () => {
      await create();

      const money = amountField().closest('app-money-field');
      expect(money).not.toBeNull();
      expect(text(money!)).toBe('$');
      expect(amountField().inputMode).toBe('decimal');
    });

    it('Save is active on an empty sheet', async () => {
      await create();

      expect(mustButton(sheet(), 'Save').disabled).toBe(false);
    });
  });

  describe('Amount', () => {
    it.each([
      ['a letter', '12', 'a', '12'],
      ['a minus sign', '', '-', ''],
      ['a third decimal', '12.34', '5', '12.34'],
      ['a value above $999,999.99', '999999.99', '9', '999,999.99'],
    ])('refuses %s', async (_, before, key, shown) => {
      await create();
      await typeAmount(before);

      await typeAmount(key);

      expect(amountField().value).toBe(shown);
    });

    it('takes $999,999.99 and sends it as a number', async () => {
      await create();
      await typeName('Truck');
      await typeAmount('999999.99');

      await save();

      expect(addExpense).toHaveBeenCalledWith(JOB_ID, { name: 'Truck', amount: 999999.99 });
    });
  });

  describe('Save with errors', () => {
    it('on an empty sheet shows the errors in place of the hints, marks both fields, and sends nothing', async () => {
      await create();

      await save();

      expect(description(nameField())).toBe(NAME_REQUIRED);
      expect(description(amountField())).toBe(AMOUNT_ERROR);
      expect(nameField().getAttribute('aria-invalid')).toBe('true');
      expect(amountField().getAttribute('aria-invalid')).toBe('true');
      expect(text(sheet())).not.toContain(NAME_HINT);
      expect(text(sheet())).not.toContain(AMOUNT_HINT);
      // The shared field error: the ⓘ before each text.
      const errors = [...sheet().querySelectorAll('app-field-error')];
      expect(errors.map((error) => text(error))).toEqual([NAME_REQUIRED, AMOUNT_ERROR]);
      for (const error of errors) {
        expect(error.querySelector('app-icon')).not.toBeNull();
      }
      expect(addExpense).not.toHaveBeenCalled();
      expect(saved).toHaveLength(0);
      expect(closed).toBe(0);
    });

    it('refuses a name of spaces only with "Add an expense name."', async () => {
      await create();
      await typeName('    ');
      await typeAmount('60');

      await save();

      expect(description(nameField())).toBe(NAME_REQUIRED);
      expect(description(amountField())).toBe(AMOUNT_HINT);
      expect(addExpense).not.toHaveBeenCalled();
    });

    it('refuses a typed name of 101 characters, never cut off', async () => {
      await create();
      await typeName('a'.repeat(101));
      await typeAmount('60');

      await save();

      expect(nameField().value).toHaveLength(101);
      expect(description(nameField())).toBe(NAME_TOO_LONG);
      expect(addExpense).not.toHaveBeenCalled();
    });

    it('refuses a pasted name of 101 characters, never cut off', async () => {
      await create();
      await pasteName('a'.repeat(101));
      await typeAmount('60');

      await save();

      expect(nameField().value).toHaveLength(101);
      expect(description(nameField())).toBe(NAME_TOO_LONG);
      expect(addExpense).not.toHaveBeenCalled();
    });

    // A text input drops a pasted \n itself; U+2028 (a line separator) gets through, so the rule must catch it.
    it('refuses a pasted line break with "Keep the expense name on one line."', async () => {
      await create();
      await pasteName('Mulch 12 bags');
      await typeAmount('60');

      await save();

      expect(description(nameField())).toBe(NAME_ONE_LINE);
      expect(addExpense).not.toHaveBeenCalled();
    });

    it('takes a name of exactly 100 characters', async () => {
      await create();
      await typeName('a'.repeat(100));
      await typeAmount('60');

      await save();

      expect(addExpense).toHaveBeenCalledWith(JOB_ID, { name: 'a'.repeat(100), amount: 60 });
    });

    it.each([
      ['empty', ''],
      ['$0.00', '0.00'],
    ])('refuses an amount that is %s with "Enter an amount more than $0."', async (_, amount) => {
      await create();
      await typeName('Fuel');
      await typeAmount(amount);

      await save();

      expect(description(amountField())).toBe(AMOUNT_ERROR);
      expect(amountField().getAttribute('aria-invalid')).toBe('true');
      expect(description(nameField())).toBe(NAME_HINT);
      expect(addExpense).not.toHaveBeenCalled();
    });

    it('shows no error while typing before the first Save', async () => {
      await create();

      await typeName('a'.repeat(101));
      await typeAmount('0');

      expect(description(nameField())).toBe(NAME_HINT);
      expect(description(amountField())).toBe(AMOUNT_HINT);
      expect(nameField().getAttribute('aria-invalid')).not.toBe('true');
    });
  });

  describe('live errors after Save', () => {
    it('update while typing and go away once the field is right; Save stays active', async () => {
      await create();
      await save();

      await typeName('Fuel');
      expect(description(nameField())).toBe(NAME_HINT);
      expect(nameField().getAttribute('aria-invalid')).not.toBe('true');
      expect(description(amountField())).toBe(AMOUNT_ERROR);

      await typeName('a'.repeat(101));
      expect(description(nameField())).toBe(NAME_TOO_LONG);

      await typeName('');
      expect(description(nameField())).toBe(NAME_REQUIRED);

      await typeAmount('15');
      expect(description(amountField())).toBe(AMOUNT_HINT);
      expect(amountField().getAttribute('aria-invalid')).not.toBe('true');

      expect(mustButton(sheet(), 'Save').disabled).toBe(false);
      expect(addExpense).not.toHaveBeenCalled();
    });

    it('a fixed sheet then saves', async () => {
      await create();
      await save();

      await fillValid();
      await save();

      expect(addExpense).toHaveBeenCalledOnce();
      expect(saved).toEqual([ADDED]);
    });
  });

  describe('a valid Save', () => {
    it('sends the trimmed name and the amount once and emits the answer', async () => {
      await create();
      await fillValid();

      await save();

      expect(addExpense).toHaveBeenCalledOnce();
      expect(addExpense).toHaveBeenCalledWith(JOB_ID, { name: 'Dumpster rental', amount: 1240 });
      expect(saved).toEqual([ADDED]);
      expect(reloads).toBe(0);
      expect(banner()).toBeNull();
    });

    it('sends the name NFC-normalised, as the server keeps it', async () => {
      await create();
      await typeName('Café supplies');
      await typeAmount('12.5');

      await save();

      expect(addExpense).toHaveBeenCalledWith(JOB_ID, { name: 'Café supplies', amount: 12.5 });
    });

    it('cannot be sent twice: a second tap while the first is on its way sends nothing', async () => {
      const answer = new Subject<ExpenseResponse>();
      addExpense.mockReturnValue(answer);
      await create();
      await fillValid();

      const submit = mustButton(sheet(), 'Save');
      submit.click();
      submit.click();
      await settle();
      mustButton(sheet(), 'Save').click();
      await settle();

      expect(addExpense).toHaveBeenCalledOnce();

      answer.next(ADDED);
      answer.complete();
      await flush();
      expect(saved).toEqual([ADDED]);
    });

    it('nothing closes the sheet while the request is on its way', async () => {
      addExpense.mockReturnValue(new Subject<ExpenseResponse>());
      await create();
      await fillValid();
      await save();

      for (const [, close] of CLOSE_WAYS) {
        await close();
      }
      fixture.componentInstance.requestClose();
      await settle();

      expect(closed).toBe(0);
      expect(discardDialog(root())).toBeNull();
    });
  });

  describe('close', () => {
    it.each(CLOSE_WAYS)('%s with nothing typed closes at once', async (_, close) => {
      await create();

      await close();

      expect(closed).toBe(1);
      expect(discardDialog(root())).toBeNull();
    });

    it('browser Back (requestClose) with nothing typed closes at once', async () => {
      await create();

      fixture.componentInstance.requestClose();
      await settle();

      expect(closed).toBe(1);
    });

    it.each(CLOSE_WAYS)(
      '%s after typing asks "Discard changes?": Keep editing keeps the values, Discard closes',
      async (_, close) => {
        await create();
        await typeName('Fuel');
        await typeAmount('15');

        await close();

        const dialog = discardDialog(root());
        expect(dialog).not.toBeNull();
        expect(accessibleName(dialog!)).toBe('Discard changes?');
        expect(text(dialog!)).toContain('Your changes will be lost.');
        const keep = mustButton(dialog!, 'Keep editing');
        const discard = mustButton(dialog!, 'Discard');
        expect(
          keep.compareDocumentPosition(discard) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
        expect(closed).toBe(0);

        await tap(dialog!, 'Keep editing');
        expect(discardDialog(root())).toBeNull();
        expect(closed).toBe(0);
        expect(nameField().value).toBe('Fuel');
        expect(amountField().value).toMatch(/^15(\.00)?$/);

        await close();
        await tap(discardDialog(root())!, 'Discard');
        await flush();
        expect(closed).toBe(1);
        expect(addExpense).not.toHaveBeenCalled();
      },
    );

    it('asks "Discard changes?" with only the Amount typed', async () => {
      await create();
      await typeAmount('15');

      await tap(sheet(), 'Cancel');

      expect(discardDialog(root())).not.toBeNull();
      expect(closed).toBe(0);
    });

    it('browser Back (requestClose) after typing asks "Discard changes?"', async () => {
      await create();
      await typeName('Fuel');

      fixture.componentInstance.requestClose();
      await settle();

      expect(discardDialog(root())).not.toBeNull();
      expect(closed).toBe(0);
      expect(nameField().value).toBe('Fuel');
    });

    it('a tap on the scrim after typing loses nothing', async () => {
      await create();
      await typeName('Fuel');

      const scrim = root().querySelector<HTMLElement>('.scrim');
      expect(scrim, 'the scrim').not.toBeNull();
      scrim!.click();
      await settle();

      expect(closed).toBe(0);
      expect(nameField().value).toBe('Fuel');
    });
  });

  describe('failures', () => {
    it('no signal: the red banner at the top with Try again, the values stay, and Try again sends again', async () => {
      addExpense.mockReturnValueOnce(throwError(NO_SIGNAL));
      await create();
      await fillValid();

      await save();

      const shown = banner();
      expect(shown).not.toBeNull();
      expect(shown!.classList).toContain('banner-danger');
      expect(text(shown!)).toContain(SAVE_NETWORK_ERROR_MESSAGE);
      expect(SAVE_NETWORK_ERROR_MESSAGE).toBe(
        "Couldn't save. Check your signal and try again. Nothing you typed is lost.",
      );
      expect(
        shown!.compareDocumentPosition(nameField()) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(nameField().value).toBe('  Dumpster rental  ');
      expect(amountField().value).toMatch(/^1,240(\.00)?$/);
      expect(saved).toHaveLength(0);
      expect(closed).toBe(0);

      await tap(shown!, 'Try again');
      await flush();

      expect(addExpense).toHaveBeenCalledTimes(2);
      expect(addExpense.mock.calls[1]).toEqual([JOB_ID, { name: 'Dumpster rental', amount: 1240 }]);
      expect(saved).toEqual([ADDED]);
    });

    it('a 500 is shown as no signal, and Try again that fails again shows the banner once', async () => {
      addExpense.mockReturnValue(
        throwError(() => problem(500, ApiProblemDetailsCode.Server_unexpected)),
      );
      await create();
      await fillValid();

      await save();
      await tap(banner()!, 'Try again');
      await flush();

      expect(addExpense).toHaveBeenCalledTimes(2);
      expect(sheet().querySelectorAll('app-banner')).toHaveLength(1);
      expect(text(banner()!)).toContain(SAVE_NETWORK_ERROR_MESSAGE);
    });

    it.each([
      [ApiProblemDetailsCode.Expense_name_required, NAME_REQUIRED],
      [ApiProblemDetailsCode.Expense_name_one_line, NAME_ONE_LINE],
      [ApiProblemDetailsCode.Expense_name_too_long, NAME_TOO_LONG],
    ])('a 400 with %s on the name shows its text under Expense name', async (code, message) => {
      addExpense.mockReturnValue(throwError(() => validation({ field: 'name', code })));
      await create();
      await fillValid();

      await save();

      expect(description(nameField())).toBe(message);
      expect(nameField().getAttribute('aria-invalid')).toBe('true');
      expect(description(amountField())).toBe(AMOUNT_HINT);
      expect(banner()).toBeNull();
      expect(nameField().value).toBe('  Dumpster rental  ');
      expect(saved).toHaveLength(0);
    });

    it('a 400 with the amount code shows its text under Amount', async () => {
      addExpense.mockReturnValue(
        throwError(() =>
          validation({ field: 'amount', code: ApiProblemDetailsCode.Expense_amount_out_of_range }),
        ),
      );
      await create();
      await fillValid();

      await save();

      expect(description(amountField())).toBe(AMOUNT_ERROR);
      expect(amountField().getAttribute('aria-invalid')).toBe('true');
      expect(banner()).toBeNull();
    });

    it('a 400 expense.too_many (the 20th was added on another device) asks for the Job to be read again, with no banner', async () => {
      addExpense.mockReturnValue(
        throwError(() =>
          validation({ field: 'expenses', code: ApiProblemDetailsCode.Expense_too_many }),
        ),
      );
      await create();
      await fillValid();

      await save();

      expect(reloads).toBe(1);
      expect(saved).toHaveLength(0);
      expect(root().querySelector('app-banner')).toBeNull();
      expect(text(root())).not.toContain(ERROR_MESSAGES[ApiProblemDetailsCode.Expense_too_many]);
    });

    it('a 404 (the Job is gone) asks for the Job to be read again, with no banner', async () => {
      addExpense.mockReturnValue(
        throwError(() => problem(404, ApiProblemDetailsCode.Resource_not_found)),
      );
      await create();
      await fillValid();

      await save();

      expect(reloads).toBe(1);
      expect(saved).toHaveLength(0);
      expect(root().querySelector('app-banner')).toBeNull();
    });

    it('a 409 shows the amber banner with Reload, which asks for the Job to be read again', async () => {
      addExpense.mockReturnValue(
        throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
      );
      await create();
      await fillValid();

      await save();

      const shown = banner();
      expect(shown).not.toBeNull();
      expect(shown!.classList).toContain('banner-warning');
      expect(text(shown!)).toContain(CHANGED);
      expect(CHANGED).toBe('This was changed on another device. Reload to see the latest.');
      expect(reloads).toBe(0);
      expect(nameField().value).toBe('  Dumpster rental  ');

      await tap(shown!, 'Reload');

      expect(reloads).toBe(1);
      expect(addExpense).toHaveBeenCalledOnce();
      expect(saved).toHaveLength(0);
    });

    it('another code shows its text in a red banner and keeps the values', async () => {
      addExpense.mockReturnValue(
        throwError(() => problem(429, ApiProblemDetailsCode.Rate_limit_exceeded)),
      );
      await create();
      await fillValid();

      await save();

      const shown = banner();
      expect(shown).not.toBeNull();
      expect(shown!.classList).toContain('banner-danger');
      expect(text(shown!)).toContain(RATE_LIMITED);
      expect(nameField().value).toBe('  Dumpster rental  ');
      expect(reloads).toBe(0);
    });
  });
});
