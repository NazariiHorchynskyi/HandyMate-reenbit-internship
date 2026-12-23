import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import type { Mock } from 'vitest';
import { ERROR_MESSAGES, SAVE_NETWORK_ERROR_MESSAGE } from '../../../api/error-messages';
import {
  ApiProblemDetailsCode,
  ExpenseResponse,
  SwaggerException,
  UpdateExpenseRequest,
} from '../../../api/generated/api-client';
import { discardDialog } from '../../../shared/ui/form-footer/form-footer.testing';
import { EXPENSE_DELETE_ERROR_MESSAGE } from '../expense-errors';
import { JobService } from '../job.service';
import { accessibleName, text, textOfIds } from '../jobs.testing';
import { ExpenseSheet } from './expense-sheet';

/*
 * The Add expense sheet in edit mode (Design Note 6.2-T2; layouts `edit_expense`, `edit_expense_errors`,
 * `edit_expense_discard`, `delete_expense_confirm`, `edit_expense_save_error`, `edit_expense_conflict`,
 * `delete_expense_error`), with the server stubbed at `JobService.updateExpense` and `deleteExpense`.
 */

const JOB_ID = 'job-1';
const SAVED: ExpenseResponse = { id: 'x-2', name: 'Fuel', amount: 15, version: 4 };
const AFTER: ExpenseResponse = { id: 'x-2', name: 'Fuel and oil', amount: 22.5, version: 5 };

const NAME_REQUIRED = ERROR_MESSAGES[ApiProblemDetailsCode.Expense_name_required];
const AMOUNT_ERROR = ERROR_MESSAGES[ApiProblemDetailsCode.Expense_amount_out_of_range];
const CHANGED = ERROR_MESSAGES[ApiProblemDetailsCode.Resource_changed_elsewhere];
const RATE_LIMITED = ERROR_MESSAGES[ApiProblemDetailsCode.Rate_limit_exceeded];

function problem(status: number, code: string, errors?: { field: string; code: string }[]) {
  return { type: 't', title: 'x', status, code, errors };
}

const NO_SIGNAL = () => new SwaggerException('Network', 0, '', {}, null);

describe('ExpenseSheet in edit mode', () => {
  let fixture: ComponentFixture<ExpenseSheet>;
  let updateExpense: Mock<
    (jobId: string, expenseId: string, body: UpdateExpenseRequest) => Observable<ExpenseResponse>
  >;
  let deleteExpense: Mock<(jobId: string, expenseId: string, version: number) => Observable<void>>;
  let saved: ExpenseResponse[];
  let deleted: string[];
  let closed: number;
  let reloads: number;

  beforeEach(() => {
    updateExpense = vi.fn(() => of(AFTER));
    deleteExpense = vi.fn(() => of(undefined));
    TestBed.configureTestingModule({
      providers: [{ provide: JobService, useValue: { updateExpense, deleteExpense } }],
    });
  });

  async function create(expense: ExpenseResponse = SAVED): Promise<void> {
    fixture = TestBed.createComponent(ExpenseSheet);
    fixture.componentRef.setInput('jobId', JOB_ID);
    fixture.componentRef.setInput('expense', expense);
    saved = [];
    deleted = [];
    closed = 0;
    reloads = 0;
    fixture.componentInstance.saved.subscribe((value) => saved.push(value));
    fixture.componentInstance.deleted.subscribe((id) => deleted.push(id));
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

  async function flush(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    await settle();
  }

  function sheet(): HTMLElement {
    const found = root().querySelector<HTMLElement>('[role="dialog"]');
    if (found === null) {
      throw new Error('The sheet is not drawn');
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

  function field(name: string): HTMLInputElement {
    const found = [...sheet().querySelectorAll<HTMLInputElement>('input')].find((candidate) =>
      accessibleName(candidate).startsWith(name),
    );
    if (found === undefined) {
      throw new Error(`No field "${name}"`);
    }
    return found;
  }

  const nameField = () => field('Expense name');
  const amountField = () => field('Amount');

  function description(element: Element): string {
    return textOfIds(element.getAttribute('aria-describedby'));
  }

  async function typeName(value: string): Promise<void> {
    const input = nameField();
    input.value = value;
    input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
    await settle();
  }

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

  async function save(): Promise<void> {
    const submit = mustButton(sheet(), 'Save');
    submit.focus();
    submit.click();
    await settle();
    await flush();
  }

  function banner(): HTMLElement | null {
    return sheet().querySelector<HTMLElement>('app-banner');
  }

  async function pressEscape(): Promise<void> {
    sheet().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await settle();
  }

  /** "Delete this expense?" inside the sheet, or `null`. */
  function confirm(): HTMLElement | null {
    return (
      [...root().querySelectorAll<HTMLElement>('[role="alertdialog"]')].find(
        (candidate) => accessibleName(candidate) === 'Delete this expense?',
      ) ?? null
    );
  }

  function mustConfirm(): HTMLElement {
    const found = confirm();
    if (found === null) {
      throw new Error('"Delete this expense?" is not open');
    }
    return found;
  }

  describe('opening', () => {
    it('shows "Edit expense" with the saved name and amount, no hints, and Delete under the fields', async () => {
      await create();

      expect(accessibleName(sheet())).toBe('Edit expense');
      expect(text(sheet().querySelector('h2')!)).toBe('Edit expense');
      expect(nameField().value).toBe('Fuel');
      expect(amountField().value).toBe('15.00');
      expect(description(nameField())).toBe('');
      expect(description(amountField())).toBe('');
      expect(text(sheet())).not.toContain('What you paid for');
      expect(text(sheet())).not.toContain('The amount you paid');

      const del = mustButton(sheet(), 'Delete expense');
      expect(
        amountField().compareDocumentPosition(del) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(
        del.compareDocumentPosition(mustButton(sheet(), 'Save')) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(named(sheet(), 'Cancel')).not.toBeNull();
      expect(named(sheet(), 'Close')).not.toBeNull();
    });

    it('New expense has no Delete', async () => {
      fixture = TestBed.createComponent(ExpenseSheet);
      fixture.componentRef.setInput('jobId', JOB_ID);
      fixture.detectChanges();
      await settle();

      expect(accessibleName(sheet())).toBe('New expense');
      expect(named(sheet(), 'Delete expense')).toBeNull();
    });
  });

  describe('Save', () => {
    it('sends the cleaned name, the amount and the Expense version once, and emits the answer', async () => {
      await create();
      await typeName('  Fuel and oil  ');
      await changeAmount('22.50');

      await save();

      expect(updateExpense).toHaveBeenCalledTimes(1);
      expect(updateExpense).toHaveBeenCalledWith(JOB_ID, 'x-2', {
        name: 'Fuel and oil',
        amount: 22.5,
        version: 4,
      });
      expect(saved).toEqual([AFTER]);
      expect(closed).toBe(0);
    });

    it('with no change closes at once and sends nothing', async () => {
      await create();
      await typeName('  Fuel ');

      await save();

      expect(updateExpense).not.toHaveBeenCalled();
      expect(saved).toEqual([]);
      expect(closed).toBe(1);
    });

    it('shows the field errors of Add expense in the hints place after Save, and sends nothing', async () => {
      await create();
      await typeName('   ');
      await changeAmount('0');

      await save();

      expect(updateExpense).not.toHaveBeenCalled();
      expect(nameField().getAttribute('aria-invalid')).toBe('true');
      expect(description(nameField())).toBe(NAME_REQUIRED);
      expect(description(amountField())).toBe(AMOUNT_ERROR);
    });

    it('a cleared Amount is a change and an error', async () => {
      await create();
      await changeAmount('');

      await save();

      expect(updateExpense).not.toHaveBeenCalled();
      expect(closed).toBe(0);
      expect(description(amountField())).toBe(AMOUNT_ERROR);
    });

    it('shows a field code under its field and keeps the values', async () => {
      updateExpense.mockReturnValue(
        throwError(() =>
          problem(400, ApiProblemDetailsCode.Validation_failed, [
            { field: 'name', code: ApiProblemDetailsCode.Expense_name_too_long },
          ]),
        ),
      );
      await create();
      await typeName('Fuel and oil');

      await save();

      expect(description(nameField())).toBe(
        ERROR_MESSAGES[ApiProblemDetailsCode.Expense_name_too_long],
      );
      expect(nameField().value).toBe('Fuel and oil');
      expect(saved).toEqual([]);
    });

    it('with no signal shows the red banner with Try again, keeps the values, and Try again sends once more', async () => {
      updateExpense.mockReturnValueOnce(throwError(NO_SIGNAL));
      await create();
      await typeName('Fuel and oil');

      await save();

      expect(banner()).not.toBeNull();
      expect(text(banner()!)).toContain(SAVE_NETWORK_ERROR_MESSAGE);
      expect(nameField().value).toBe('Fuel and oil');
      expect(closed).toBe(0);

      await tap(banner()!, 'Try again');
      await flush();

      expect(updateExpense).toHaveBeenCalledTimes(2);
      expect(saved).toEqual([AFTER]);
    });

    it('409 shows the amber banner with Reload, which asks for a new read', async () => {
      updateExpense.mockReturnValue(
        throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
      );
      await create();
      await typeName('Fuel and oil');

      await save();

      expect(text(banner()!)).toContain(CHANGED);
      expect(nameField().value).toBe('Fuel and oil');
      await tap(banner()!, 'Reload');
      expect(reloads).toBe(1);
    });

    it('404 asks for a new read at once, with no banner', async () => {
      updateExpense.mockReturnValue(
        throwError(() => problem(404, ApiProblemDetailsCode.Resource_not_found)),
      );
      await create();
      await typeName('Fuel and oil');

      await save();

      expect(reloads).toBe(1);
      expect(banner()).toBeNull();
    });
  });

  describe('closing', () => {
    it.each<[string, () => Promise<void>]>([
      ['Cancel', () => tap(sheet(), 'Cancel')],
      ['✕', () => tap(sheet(), 'Close')],
      ['Esc', () => pressEscape()],
    ])('%s with nothing changed closes at once', async (_, close) => {
      await create();

      await close();

      expect(closed).toBe(1);
      expect(discardDialog(root())).toBeNull();
    });

    it('spaces around the name are no change', async () => {
      await create();
      await typeName(' Fuel  ');

      await tap(sheet(), 'Cancel');

      expect(closed).toBe(1);
    });

    it.each<[string, () => Promise<void>]>([
      ['Cancel', () => tap(sheet(), 'Cancel')],
      ['✕', () => tap(sheet(), 'Close')],
      ['Esc', () => pressEscape()],
    ])(
      '%s with a change asks "Discard changes?"; Keep editing keeps it, Discard closes',
      async (_, close) => {
        await create();
        await changeAmount('16.00');

        await close();

        const dialog = discardDialog(root());
        expect(dialog).not.toBeNull();
        expect(closed).toBe(0);
        await tap(dialog!, 'Keep editing');
        expect(discardDialog(root())).toBeNull();
        expect(amountField().value).toBe('16.00');

        await close();
        await tap(discardDialog(root())!, 'Discard');
        expect(closed).toBe(1);
        expect(updateExpense).not.toHaveBeenCalled();
      },
    );

    it('requestClose (browser Back) asks "Discard changes?" with a change and closes at once without', async () => {
      await create();
      fixture.componentInstance.requestClose();
      await settle();
      expect(closed).toBe(1);

      await create();
      await changeAmount('16.00');
      fixture.componentInstance.requestClose();
      await settle();
      expect(closed).toBe(0);
      expect(discardDialog(root())).not.toBeNull();
    });

    it('nothing closes while the Save is on its way', async () => {
      updateExpense.mockReturnValue(new Subject<ExpenseResponse>());
      await create();
      await typeName('Fuel and oil');

      await save();
      await pressEscape();
      fixture.componentInstance.requestClose();
      await settle();

      expect(closed).toBe(0);
      expect(discardDialog(root())).toBeNull();
    });
  });

  describe('Delete', () => {
    it('asks "Delete this expense?" with its line, Keep in focus and Delete', async () => {
      await create();

      await tap(sheet(), 'Delete expense');

      const dialog = mustConfirm();
      expect(text(dialog)).toContain('It will be removed from this job.');
      expect(named(dialog, 'Delete')).not.toBeNull();
      expect(document.activeElement).toBe(mustButton(dialog, 'Keep'));
      expect(deleteExpense).not.toHaveBeenCalled();
    });

    it('stays disabled while a Save is on its way, and a tap sends no DELETE', async () => {
      const answer = new Subject<ExpenseResponse>();
      updateExpense.mockReturnValue(answer);
      await create();
      await changeAmount('16.00');

      await save();

      const button = mustButton(sheet(), 'Delete expense');
      expect(button.disabled).toBe(true);
      button.click();
      await settle();
      expect(confirm()).toBeNull();
      expect(deleteExpense).not.toHaveBeenCalled();
      expect(updateExpense).toHaveBeenCalledTimes(1);

      answer.next({ ...SAVED, amount: 16, version: SAVED.version + 1 });
      answer.complete();
      await flush();
      expect(saved).toHaveLength(1);
    });

    it('Keep closes the dialog, sends nothing and keeps the sheet and its values', async () => {
      await create();
      await changeAmount('16.00');
      await tap(sheet(), 'Delete expense');

      await tap(mustConfirm(), 'Keep');

      expect(confirm()).toBeNull();
      expect(deleteExpense).not.toHaveBeenCalled();
      expect(closed).toBe(0);
      expect(amountField().value).toBe('16.00');
      expect(discardDialog(root())).toBeNull();
    });

    it('Esc and Back close the dialog first, not the sheet', async () => {
      await create();
      await tap(sheet(), 'Delete expense');
      mustConfirm().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await settle();
      expect(confirm()).toBeNull();
      expect(closed).toBe(0);

      await tap(sheet(), 'Delete expense');
      fixture.componentInstance.requestClose();
      await settle();
      expect(confirm()).toBeNull();
      expect(closed).toBe(0);
      expect(accessibleName(sheet())).toBe('Edit expense');
    });

    it('Delete sends DELETE once with the Expense version, the dialog busy, then emits deleted', async () => {
      const answer = new Subject<void>();
      deleteExpense.mockReturnValue(answer);
      await create();
      await tap(sheet(), 'Delete expense');

      await tap(mustConfirm(), 'Delete');

      expect(deleteExpense).toHaveBeenCalledTimes(1);
      expect(deleteExpense).toHaveBeenCalledWith(JOB_ID, 'x-2', 4);
      const action = mustButton(mustConfirm(), 'Delete');
      expect(action.getAttribute('aria-busy')).toBe('true');
      action.click();
      await settle();
      expect(deleteExpense).toHaveBeenCalledTimes(1);
      await pressEscape();
      expect(confirm()).not.toBeNull();
      expect(closed).toBe(0);

      answer.next();
      answer.complete();
      await flush();

      expect(deleted).toEqual(['x-2']);
    });

    it('Back (requestClose) while the DELETE is on its way changes nothing', async () => {
      const answer = new Subject<void>();
      deleteExpense.mockReturnValue(answer);
      await create();
      await tap(sheet(), 'Delete expense');
      await tap(mustConfirm(), 'Delete');

      fixture.componentInstance.requestClose();
      await settle();

      expect(confirm()).not.toBeNull();
      expect(closed).toBe(0);
      expect(deleted).toEqual([]);
      expect(deleteExpense).toHaveBeenCalledTimes(1);
    });

    it('Esc and a tap on the scrim while the DELETE is on its way change nothing', async () => {
      const answer = new Subject<void>();
      deleteExpense.mockReturnValue(answer);
      await create();
      await tap(sheet(), 'Delete expense');
      await tap(mustConfirm(), 'Delete');

      await pressEscape();
      root().querySelector<HTMLElement>('app-confirm-dialog .scrim')?.click();
      await settle();

      expect(confirm()).not.toBeNull();
      expect(closed).toBe(0);
      expect(deleted).toEqual([]);
      expect(deleteExpense).toHaveBeenCalledTimes(1);

      answer.next();
      answer.complete();
      await flush();
      expect(deleted).toEqual(['x-2']);
    });

    it('with no signal closes the dialog, shows the red banner, and Try again sends the same DELETE', async () => {
      deleteExpense.mockReturnValueOnce(throwError(NO_SIGNAL));
      await create();
      await tap(sheet(), 'Delete expense');
      await tap(mustConfirm(), 'Delete');
      await flush();

      expect(confirm()).toBeNull();
      expect(text(banner()!)).toContain(EXPENSE_DELETE_ERROR_MESSAGE);
      expect(closed).toBe(0);
      expect(deleted).toEqual([]);

      await tap(banner()!, 'Try again');
      await flush();

      expect(deleteExpense).toHaveBeenCalledTimes(2);
      expect(deleteExpense).toHaveBeenLastCalledWith(JOB_ID, 'x-2', 4);
      expect(deleted).toEqual(['x-2']);
    });

    it('404 asks for a new read, with no banner', async () => {
      deleteExpense.mockReturnValue(
        throwError(() => problem(404, ApiProblemDetailsCode.Resource_not_found)),
      );
      await create();
      await tap(sheet(), 'Delete expense');
      await tap(mustConfirm(), 'Delete');
      await flush();

      expect(reloads).toBe(1);
      expect(deleted).toEqual([]);
      expect(banner()).toBeNull();
    });

    it('409 closes the dialog and shows the amber banner with Reload', async () => {
      deleteExpense.mockReturnValue(
        throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
      );
      await create();
      await tap(sheet(), 'Delete expense');
      await tap(mustConfirm(), 'Delete');
      await flush();

      expect(confirm()).toBeNull();
      expect(text(banner()!)).toContain(CHANGED);
      await tap(banner()!, 'Reload');
      expect(reloads).toBe(1);
      expect(deleteExpense).toHaveBeenCalledTimes(1);
    });

    it('any other code shows the red banner with its text and no action', async () => {
      deleteExpense.mockReturnValue(
        throwError(() => problem(429, ApiProblemDetailsCode.Rate_limit_exceeded)),
      );
      await create();
      await tap(sheet(), 'Delete expense');
      await tap(mustConfirm(), 'Delete');
      await flush();

      expect(confirm()).toBeNull();
      expect(text(banner()!)).toContain(RATE_LIMITED);
      expect(named(banner()!, 'Try again')).toBeNull();
      expect(named(banner()!, 'Reload')).toBeNull();
    });
  });
});
