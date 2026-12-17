import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  FormField,
  FormRoot,
  REQUIRED,
  TreeValidationResult,
  ValidationError,
  apply,
  form,
  metadata,
  readonly,
  schema,
  submit,
  validate,
} from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';
import { SAVE_NETWORK_ERROR_MESSAGE, errorMessageFor } from '../../../api/error-messages';
import { ApiProblemDetailsCode, ExpenseResponse } from '../../../api/generated/api-client';
import { Banner } from '../../../shared/ui/banner/banner';
import { ConfirmDialog } from '../../../shared/ui/confirm-dialog/confirm-dialog';
import { FieldError } from '../../../shared/ui/field-error/field-error';
import { FormFooter } from '../../../shared/ui/form-footer/form-footer';
import { MoneyField } from '../../../shared/ui/money-field/money-field';
import { Sheet } from '../../../shared/ui/sheet/sheet';
import { errorMessages } from '../../../shared/validation/validation-messages';
import {
  EXPENSE_DELETE_ERROR_MESSAGE,
  EXPENSE_FIELDS,
  ExpenseError,
  ExpenseField,
  toExpenseError,
} from '../expense-errors';
import {
  cleanExpenseName,
  expenseAmountError,
  expenseNameError,
  sameExpense,
} from '../expense-rules';
import { JobService } from '../job.service';

/** What the Provider types: the name as typed (never cut or trimmed in the field) and the amount, `null` when empty. */
interface ExpenseModel {
  name: string;
  amount: number | null;
}

/** The `kind` of each error of the sheet; a `server` error carries the text the server returned for the field. */
const EXPENSE_ERROR = {
  name: 'expenseName',
  amount: 'expenseAmount',
  server: 'server',
} as const;

/** Empty for Add expense; the saved name and amount for Edit expense. */
function modelOf(expense: ExpenseResponse | null): ExpenseModel {
  return expense === null
    ? { name: '', amount: null }
    : { name: expense.name, amount: expense.amount };
}

/** The client rules of the sheet (Design Note 6.1-T2, decision 7): one error per field. No `maxlength` on the name. */
const expenseSchema = schema<ExpenseModel>((path) => {
  // Sets `required` on the inputs (the `*` is hidden from screen readers); the texts are the validators' below.
  metadata(path.name, REQUIRED, () => true);
  metadata(path.amount, REQUIRED, () => true);
  validate(path.name, ({ value }) => {
    const message = expenseNameError(value());
    return message === null ? [] : [{ kind: EXPENSE_ERROR.name, message }];
  });
  validate(path.amount, ({ value }) => {
    const message = expenseAmountError(value());
    return message === null ? [] : [{ kind: EXPENSE_ERROR.amount, message }];
  });
});

/** The banner at the top of the sheet: what failed, and the one action that can help. */
interface SheetBanner {
  readonly variant: 'warning' | 'danger';
  readonly text: string;
  /**
   * `retry`: Try again, Save once more; `retryDelete`: Try again, the same Delete once more; `reload`: Reload, the Job
   * is read again.
   */
  readonly action: 'retry' | 'retryDelete' | 'reload' | null;
}

/**
 * The Add expense sheet over the Job screen (Design Note 6.1-T2; layouts `layouts/add-expense/` add_expense_360,
 * add_expense_errors_360, add_expense_errors_large_text_360, add_expense_save_error_360, add_expense_discard_360): the
 * shared `app-sheet`, **Expense name \*** and **Amount \*** (the shared money field), and Cancel / Save. It sends the
 * Expense itself through `JobService.addExpense`; the Job screen puts the answer into the Job (decisions 1 and 2).
 *
 * - The errors show after the first Save, in place of the hints, and then follow what is typed. Save stays active. The
 *   name is sent trimmed and NFC-normalised, but the field keeps what was typed; it has no `maxlength`.
 * - One request at a time: Save shows the footer's busy state, the fields are read-only, and nothing closes.
 * - `201`: `saved` with the answer. No signal, a `5xx` or `server.unexpected`: the red banner with Try again (Save
 *   once more). Field codes: under their field. `409`: the amber banner with Reload (`reloadRequested`). `404` and
 *   `expense.too_many`: `reloadRequested` at once, with no banner (decisions 3 and 4). Any other code: the red banner
 *   with its text. What was typed stays.
 * - Cancel, ✕, Esc and Back (`requestClose()`) close at once with nothing typed, else ask "Discard changes?" (the
 *   shared footer); the scrim does nothing then.
 *
 * Edit expense (Design Note 6.2-T2; layouts `layouts/edit-expense/`): with the `expense` input the sheet is the same
 * sheet, titled "Edit expense", filled with the saved values and with no hints; `dirty` compares with them. Save sends
 * `updateExpense` with the Expense's `version` (and, with no change, closes and sends nothing). **Delete** asks "Delete
 * this expense?" and sends `deleteExpense`: `deleted` with the id; no signal: the red banner with Try again (the same
 * `DELETE`); `409`: the amber banner with Reload; `404`: `reloadRequested`; any other code: the red banner. Back closes
 * the dialog first; nothing closes while a request is on its way.
 */
@Component({
  selector: 'app-expense-sheet',
  imports: [Banner, ConfirmDialog, FieldError, FormField, FormFooter, FormRoot, MoneyField, Sheet],
  templateUrl: './expense-sheet.html',
  styleUrl: './expense-sheet.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExpenseSheet {
  /** The Job the Expense is added to. */
  readonly jobId = input.required<string>();

  /** The Expense open in the sheet (Design Note 6.2-T2); `null` for Add expense. */
  readonly expense = input<ExpenseResponse | null>(null);

  /** The Expense was deleted: its id. The Job screen closes the sheet and removes the row. */
  readonly deleted = output<string>();
  /** The Expense was saved: the server's answer. The Job screen closes the sheet and adds the row. */
  readonly saved = output<ExpenseResponse>();
  /** Closed with nothing saved (Cancel, ✕, Esc, Back or Discard). */
  readonly closed = output<void>();
  /** The Job must be read again: Reload of the amber banner, a `404` or `expense.too_many`. */
  readonly reloadRequested = output<void>();

  private readonly jobs = inject(JobService);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly footer = viewChild(FormFooter);
  private readonly formMessage = viewChild<Banner>('formMessage');

  /** The Save is on its way: nothing else is sent, the fields are read-only, and nothing closes. */
  protected readonly saving = signal(false);
  /** The Delete is on its way (the dialog is busy): as `saving`. */
  protected readonly deleting = signal(false);
  /** A request is on its way. */
  protected readonly busy = computed(() => this.saving() || this.deleting());
  /** "Delete this expense?" shows over the sheet. */
  protected readonly confirmingDelete = signal(false);
  /** Edit expense: the Expense is given; Add expense: `null`. */
  protected readonly editing = computed(() => this.expense() !== null);

  private readonly model = linkedSignal<ExpenseModel>(() => modelOf(this.expense()));

  protected readonly form = form(
    this.model,
    (path) => {
      apply(path, expenseSchema);
      readonly(path, () => this.busy());
    },
    {
      submission: {
        action: () => this.send(),
        onInvalid: () => {
          this.retrying = false;
          this.prepare();
          this.footer()?.reset();
          this.focusFirstError();
        },
      },
    },
  );

  /** Errors show after the first Save; from then on they follow what is typed. */
  private readonly submitted = signal(false);
  /** Try again of the red banner started this Save: the banner stays, busy, until the answer. */
  private retrying = false;

  /** One error at a time: the client's, or the server's when the client finds none. */
  protected readonly nameErrors = computed(() => this.visible(this.form.name().errors()));
  protected readonly amountErrors = computed(() => this.visible(this.form.amount().errors()));

  protected readonly banner = signal<SheetBanner | null>(null);
  protected readonly bannerActionLabel = computed(() => {
    switch (this.banner()?.action) {
      case 'retry':
      case 'retryDelete':
        return 'Try again';
      case 'reload':
        return 'Reload';
      default:
        return undefined;
    }
  });

  /**
   * Add expense: something is typed (spaces alone in the name are nothing). Edit expense: the cleaned name or the amount
   * in cents differs from the saved Expense.
   */
  protected readonly dirty = computed(() => {
    const { name, amount } = this.model();
    const saved = this.expense();
    return saved === null
      ? cleanExpenseName(name) !== '' || amount !== null
      : !sameExpense(name, amount, saved);
  });

  /**
   * Browser Back: as ✕, but "Delete this expense?" closes first (as Keep expense), and nothing closes while a request is
   * on its way.
   */
  requestClose(): void {
    if (this.deleting()) {
      return;
    }
    if (this.confirmingDelete()) {
      this.confirmingDelete.set(false);
      return;
    }
    this.footer()?.requestClose();
  }

  protected askDelete(): void {
    if (!this.busy()) {
      this.confirmingDelete.set(true);
    }
  }

  /** Keep expense, Esc or the scrim of "Delete this expense?": the dialog closes, nothing is sent. */
  protected keepExpense(): void {
    if (!this.deleting()) {
      this.confirmingDelete.set(false);
    }
  }

  /** Delete in "Delete this expense?": sends the `DELETE` with the Expense's `version`, the dialog busy. */
  protected confirmDelete(): void {
    void this.sendDelete();
  }

  /** Enter in a field does nothing: the keyboard's Go key never saves by accident, and no line break is typed. */
  protected blockEnter(event: Event): void {
    event.preventDefault();
  }

  /** The action of the top banner: Try again sends Save once more, Reload asks for the Job to be read again. */
  protected runBannerAction(): void {
    const action = this.banner()?.action;
    if (this.busy() || action === null || action === undefined) {
      return;
    }
    if (action === 'reload') {
      this.reloadRequested.emit();
      return;
    }
    if (action === 'retryDelete') {
      this.retrying = true;
      void this.sendDelete();
      return;
    }
    this.retrying = true;
    void submit(this.form);
  }

  /** Save: sends what is typed, once. Server errors for a field are shown under it by Signal Forms. */
  private async send(): Promise<TreeValidationResult> {
    if (this.busy()) {
      return undefined;
    }
    this.prepare();
    const { name, amount } = this.model();
    const saved = this.expense();
    if (saved !== null && sameExpense(name, amount, saved)) {
      // Nothing changed: nothing to send (Design Note 6.2-T2, decision E).
      this.closed.emit();
      return undefined;
    }
    this.saving.set(true);
    try {
      const body = { name: cleanExpenseName(name), amount: amount ?? 0 };
      const expense = await firstValueFrom(
        saved === null
          ? this.jobs.addExpense(this.jobId(), body)
          : this.jobs.updateExpense(this.jobId(), saved.id, { ...body, version: saved.version }),
      );
      if (!this.destroyRef.destroyed) {
        this.saved.emit(expense);
      }
      return undefined;
    } catch (error) {
      return this.destroyRef.destroyed ? undefined : this.onFailed(toExpenseError(error));
    } finally {
      this.retrying = false;
      if (!this.destroyRef.destroyed) {
        this.saving.set(false);
      }
    }
  }

  /** Delete: one request at a time; every answer but `204` closes the dialog and shows its banner or asks for a read. */
  private async sendDelete(): Promise<void> {
    const saved = this.expense();
    if (saved === null || this.busy()) {
      return;
    }
    if (!this.retrying) {
      this.banner.set(null);
    }
    this.deleting.set(true);
    try {
      await firstValueFrom(this.jobs.deleteExpense(this.jobId(), saved.id, saved.version), {
        defaultValue: undefined,
      });
      if (!this.destroyRef.destroyed) {
        this.deleted.emit(saved.id);
      }
    } catch (error) {
      if (!this.destroyRef.destroyed) {
        this.confirmingDelete.set(false);
        this.onDeleteFailed(toExpenseError(error));
      }
    } finally {
      this.retrying = false;
      if (!this.destroyRef.destroyed) {
        this.deleting.set(false);
      }
    }
  }

  private onDeleteFailed(error: ExpenseError): void {
    switch (error.kind) {
      case 'network':
        this.showBanner({
          variant: 'danger',
          text: EXPENSE_DELETE_ERROR_MESSAGE,
          action: 'retryDelete',
        });
        return;
      case 'conflict':
        this.showBanner({
          variant: 'warning',
          text: errorMessageFor(ApiProblemDetailsCode.Resource_changed_elsewhere),
          action: 'reload',
        });
        return;
      case 'gone':
      case 'tooMany':
        this.banner.set(null);
        this.reloadRequested.emit();
        return;
      case 'fields':
        this.showBanner({ variant: 'danger', text: error.errors[0].message, action: null });
        return;
      case 'banner':
        this.showBanner({ variant: 'danger', text: error.message, action: null });
        return;
    }
  }

  private onFailed(error: ExpenseError): TreeValidationResult {
    switch (error.kind) {
      case 'fields': {
        const first = EXPENSE_FIELDS.find((field) => error.errors.some((e) => e.field === field));
        if (first !== undefined) {
          afterNextRender(() => this.focusField(first), { injector: this.injector });
        }
        return error.errors.map(({ field, message }) => ({
          fieldTree: this.form[field] as ValidationError.WithFieldTree['fieldTree'],
          kind: EXPENSE_ERROR.server,
          message,
        }));
      }
      case 'network':
        this.showBanner({ variant: 'danger', text: SAVE_NETWORK_ERROR_MESSAGE, action: 'retry' });
        return undefined;
      case 'conflict':
        this.showBanner({
          variant: 'warning',
          text: errorMessageFor(ApiProblemDetailsCode.Resource_changed_elsewhere),
          action: 'reload',
        });
        return undefined;
      // `tooMany`: the Job already has 20, added on another device or by a Save whose answer was lost. No banner: the
      // new read hides Add expense (Design Note 6.3/6.4/6.5-T1, decision 5).
      case 'tooMany':
      case 'gone':
        this.banner.set(null);
        this.reloadRequested.emit();
        return undefined;
      case 'banner':
        this.showBanner({ variant: 'danger', text: error.message, action: null });
        return undefined;
    }
  }

  /** Each Save: shows the errors from now on and clears the last banner (Try again keeps it, busy, until the answer). */
  private prepare(): void {
    this.submitted.set(true);
    if (!this.retrying) {
      this.banner.set(null);
    }
  }

  private visible(errors: readonly ValidationError[]): string[] {
    return this.submitted() ? errorMessages(errors).slice(0, 1) : [];
  }

  private showBanner(banner: SheetBanner): void {
    this.banner.set(banner);
    afterNextRender(() => this.formMessage()?.focus(), { injector: this.injector });
  }

  private focusFirstError(): void {
    const first = EXPENSE_FIELDS.find((field) => this.form[field]().errors().length > 0);
    if (first !== undefined) {
      this.focusField(first);
    }
  }

  private focusField(field: ExpenseField): void {
    this.form[field]().focusBoundControl();
  }
}
