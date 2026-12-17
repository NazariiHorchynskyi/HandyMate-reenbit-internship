import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Observable, of, throwError } from 'rxjs';
import type { Mock } from 'vitest';
import {
  AddExpenseRequest,
  ApiProblemDetailsCode,
  ExpenseResponse,
  SwaggerException,
} from '../../../api/generated/api-client';
import { JobService } from '../job.service';
import { accessibleName } from '../jobs.testing';
import { ExpenseSheet } from './expense-sheet';

/*
 * Where the focus goes after a failed Save of the Add expense sheet (Design Note 6.1-T2), as in the Visit sheet: the
 * first field with an error, or the banner that says what failed. The server is stubbed at `JobService.addExpense`.
 */

const ADDED: ExpenseResponse = { id: 'x-3', name: 'Dumpster rental', amount: 1240, version: 0 };

function problem(status: number, code: string, errors?: { field: string; code: string }[]) {
  return { type: 't', title: 'x', status, code, errors };
}

describe('ExpenseSheet: focus after a failed Save', () => {
  let fixture: ComponentFixture<ExpenseSheet>;
  let addExpense: Mock<(jobId: string, body: AddExpenseRequest) => Observable<ExpenseResponse>>;

  beforeEach(() => {
    addExpense = vi.fn(() => of(ADDED));
    TestBed.configureTestingModule({
      providers: [{ provide: JobService, useValue: { addExpense } }],
    });
  });

  async function settle(): Promise<void> {
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
  }

  async function create(): Promise<void> {
    fixture = TestBed.createComponent(ExpenseSheet);
    fixture.componentRef.setInput('jobId', 'job-1');
    fixture.detectChanges();
    await settle();
  }

  function sheet(): HTMLElement {
    return (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('[role="dialog"]')!;
  }

  function field(name: string): HTMLInputElement {
    const found = [...sheet().querySelectorAll<HTMLInputElement>('input')].find((candidate) =>
      accessibleName(candidate).startsWith(name),
    );
    expect(found, name).toBeDefined();
    return found!;
  }

  async function typeName(value: string): Promise<void> {
    const input = field('Expense name');
    input.value = value;
    input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
    await settle();
  }

  async function typeAmount(value: string): Promise<void> {
    const input = field('Amount');
    input.dispatchEvent(
      new InputEvent('beforeinput', {
        bubbles: true,
        cancelable: true,
        inputType: 'insertFromPaste',
      }),
    );
    input.value = value;
    input.setSelectionRange(value.length, value.length);
    input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertFromPaste' }));
    await settle();
  }

  async function fillValid(): Promise<void> {
    await typeName('Dumpster rental');
    await typeAmount('1240');
  }

  async function save(): Promise<void> {
    const submit = [...sheet().querySelectorAll<HTMLButtonElement>('button')].find(
      (candidate) => accessibleName(candidate) === 'Save',
    )!;
    submit.focus();
    submit.click();
    await settle();
    await new Promise((resolve) => setTimeout(resolve));
    await settle();
  }

  function banner(): HTMLElement | null {
    return sheet().querySelector<HTMLElement>('app-banner');
  }

  it('Save on an empty sheet puts the focus on Expense name', async () => {
    await create();

    await save();

    expect(addExpense).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(field('Expense name'));
  });

  it('a 400 with only the amount code puts the focus on the Amount input', async () => {
    addExpense.mockReturnValue(
      throwError(() =>
        problem(400, ApiProblemDetailsCode.Validation_failed, [
          { field: 'amount', code: ApiProblemDetailsCode.Expense_amount_out_of_range },
        ]),
      ),
    );
    await create();
    await fillValid();

    await save();

    expect(field('Amount').getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(field('Amount'));
  });

  it('no signal puts the focus on the danger banner', async () => {
    addExpense.mockReturnValue(throwError(() => new SwaggerException('x', 0, '', {}, null)));
    await create();
    await fillValid();

    await save();

    const shown = banner();
    expect(shown).not.toBeNull();
    expect(shown!.classList).toContain('banner-danger');
    expect(document.activeElement).toBe(shown);
  });

  it('a 409 puts the focus on the amber banner', async () => {
    addExpense.mockReturnValue(
      throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
    );
    await create();
    await fillValid();

    await save();

    const shown = banner();
    expect(shown).not.toBeNull();
    expect(shown!.classList).toContain('banner-warning');
    expect(document.activeElement).toBe(shown);
  });
});
