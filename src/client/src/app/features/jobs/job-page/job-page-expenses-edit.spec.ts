import { Location } from '@angular/common';
import { SpyLocation, provideLocationMocks } from '@angular/common/testing';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router, RouterOutlet, Routes, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import { ERROR_MESSAGES, SAVE_NETWORK_ERROR_MESSAGE } from '../../../api/error-messages';
import {
  ApiProblemDetailsCode,
  ExpenseResponse,
  JobResponse,
  JobStatus,
  SwaggerException,
  UpdateExpenseRequest,
} from '../../../api/generated/api-client';
import { AppHistoryService } from '../../../layout/provider-shell/app-history.service';
import { ScreenHeader } from '../../../layout/provider-shell/screen-header/screen-header';
import { APP_HISTORY } from '../../../shared/history/app-history';
import { VISIT_NOW, VisitNow } from '../../../shared/time/visit-now';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { JobService } from '../job.service';
import { JOBS_ROUTES } from '../jobs.routes';
import { accessibleName, text } from '../jobs.testing';
import { JobPage } from './job-page';

/*
 * Edit and delete of an Expense on the Job screen (Design Note 6.2-T2; layouts `job_expense_rows`, `edit_expense`,
 * `delete_expense_confirm`): the
 * real page, the real Expenses part and sheet, the server stubbed at `JobService`. After a Save or a Delete the page
 * puts the answer into the Job on screen: the Total in whole cents, `version` + 1, no second read and no toast. "Now"
 * is Wed, 11/25/2026, 9:00 AM.
 */

const NOW: VisitNow = { date: '2026-11-25', time: '09:00' };
const ID = 'job-1';
const TAB = { label: 'Jobs', icon: 'jobs', order: 2 };
const CHANGED = ERROR_MESSAGES[ApiProblemDetailsCode.Resource_changed_elsewhere];
const NOT_FOUND = 'This job no longer exists.';

const MULCH: ExpenseResponse = { id: 'x-1', name: 'Mulch, 12 bags', amount: 60, version: 0 };
const FUEL: ExpenseResponse = { id: 'x-2', name: 'Fuel', amount: 15, version: 0 };

function job(overrides: Partial<JobResponse> = {}): JobResponse {
  return {
    id: ID,
    status: JobStatus.Active,
    createdOn: '2026-11-18',
    canceledOn: undefined,
    paidOn: undefined,
    estimate: undefined,
    invoice: undefined,
    customer: {
      id: 'c-maple',
      name: 'Maple Grove Townhomes',
      email: 'office@maplegrove.example.com',
      phone: '5550134472',
    },
    address: '418 Cedar Lane, Springfield, IL 62704',
    description: 'Spring cleanup, mulch beds and weekly mowing',
    visits: [
      {
        id: 'v-1',
        date: '2026-11-26',
        startTime: '08:00:00',
        endTime: '11:00:00',
        purpose: 'Spring cleanup and mulch beds',
        version: 0,
      },
    ],
    version: 0,
    canBeDeleted: true,
    hasDraftDocuments: false,
    hasExpenses: false,
    expenses: [],
    expensesTotal: 0,
    ...overrides,
  };
}

/** The Job with the two first expenses, as the server sends it. */
function jobWithExpenses(overrides: Partial<JobResponse> = {}): JobResponse {
  return job({ hasExpenses: true, expenses: [MULCH, FUEL], expensesTotal: 75, ...overrides });
}

function problem(status: number, code: string, errors?: { field: string; code: string }[]) {
  return { type: 't', title: 'x', status, code, errors };
}

const NO_SIGNAL = () => new SwaggerException('x', 0, '', {}, null);

/** Stands in for `ProviderShell`: the real header over the routed screen. */
@Component({
  selector: 'app-expenses-host',
  imports: [RouterOutlet, ScreenHeader],
  providers: [
    AppHistoryService,
    { provide: APP_HISTORY, useExisting: AppHistoryService },
    ToastService,
  ],
  template: '<app-screen-header /><router-outlet />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {}

@Component({
  selector: 'app-expenses-other',
  template: '<p>Other screen</p>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Other {}

describe('JobPage: Expenses', () => {
  let harness: RouterTestingHarness;
  let location: SpyLocation;
  let get: ReturnType<typeof vi.fn<(id: string) => Observable<JobResponse>>>;
  let updateExpense: ReturnType<
    typeof vi.fn<
      (id: string, expenseId: string, body: UpdateExpenseRequest) => Observable<ExpenseResponse>
    >
  >;
  let deleteExpense: ReturnType<
    typeof vi.fn<(id: string, expenseId: string, version: number) => Observable<void>>
  >;

  const jobsRoutes: Routes = JOBS_ROUTES.map((route) =>
    route.path === '' ? { path: '', title: 'Jobs', component: Other } : route,
  );

  beforeEach(async () => {
    get = vi.fn();
    updateExpense = vi.fn();
    deleteExpense = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideLocationMocks(),
        provideRouter([
          {
            path: '',
            component: Host,
            children: [
              { path: 'jobs', data: { tab: TAB }, children: jobsRoutes },
              { path: 'customers', title: 'Customers', component: Other },
            ],
          },
        ]),
        { provide: JobService, useValue: { get, updateExpense, deleteExpense } },
        { provide: VISIT_NOW, useValue: () => NOW },
      ],
    });
    location = TestBed.inject(Location) as SpyLocation;
    TestBed.inject(Router).setUpLocationChangeListener();
    harness = await RouterTestingHarness.create();
  });

  function root(): HTMLElement {
    return harness.routeNativeElement!;
  }

  function url(): string {
    return TestBed.inject(Router).url;
  }

  async function settle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      harness.detectChanges();
      await harness.fixture.whenStable();
    }
  }

  async function settleAfterBack(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    await settle();
  }

  async function open(loaded: JobResponse = job()): Promise<void> {
    get.mockReturnValue(of(loaded));
    await harness.navigateByUrl(`/jobs/${ID}`);
    await settle();
  }

  function named(scope: ParentNode, name: string): HTMLElement | null {
    return (
      [...scope.querySelectorAll<HTMLElement>('a, button')].find(
        (candidate) => accessibleName(candidate) === name,
      ) ?? null
    );
  }

  async function tap(scope: ParentNode, name: string): Promise<void> {
    const found = named(scope, name);
    if (!found) {
      throw new Error(`No "${name}" in ${text(scope as Element).slice(0, 100)}`);
    }
    found.click();
    await settle();
  }

  function heading(name: string): HTMLElement | null {
    return (
      [...root().querySelectorAll<HTMLElement>('h2, h3, [role="heading"]')].find(
        (candidate) => text(candidate) === name,
      ) ?? null
    );
  }

  /** The Expenses part, or a failed test that says it is missing. */
  function part(): HTMLElement {
    const found = root().querySelector<HTMLElement>('app-expenses-part');
    if (found === null || heading('Expenses') === null) {
      throw new Error('No Expenses part on the Job screen');
    }
    return found;
  }

  /** The rows of the Expenses part and its Total row, each as its visible text. */
  function rows(): string[] {
    return [...part().querySelectorAll('li, .total')].map((row) => text(row));
  }

  function addExpenseButton(): HTMLElement | null {
    return named(root(), 'Add expense');
  }

  /** The Add expense sheet (`role="dialog"`), or `null` when it is closed. */
  function sheet(): HTMLElement | null {
    return root().querySelector<HTMLElement>('app-expense-sheet [role="dialog"]');
  }

  function openSheet(): HTMLElement {
    const found = sheet();
    if (!found) {
      throw new Error('The Add expense sheet is not open');
    }
    return found;
  }

  function field(name: string): HTMLInputElement {
    const found = [...openSheet().querySelectorAll<HTMLInputElement>('input')].find((candidate) =>
      accessibleName(candidate).startsWith(name),
    );
    if (!found) {
      throw new Error(`No field "${name}"`);
    }
    return found;
  }

  async function typeName(value: string): Promise<void> {
    const input = field('Expense name');
    input.value = value;
    input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
    await settle();
  }

  /** The amount as one change of the money field, as a paste makes it. */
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

  async function save(): Promise<void> {
    await tap(openSheet(), 'Save');
    await new Promise((resolve) => setTimeout(resolve, 0));
    await settle();
  }

  function toastSpy() {
    return vi.spyOn(harness.routeDebugElement!.injector.get(ToastService), 'show');
  }

  /** The `version` of the Job the page holds (nothing shows it; the Job actions send it). */
  function heldJobVersion(): number | undefined {
    const page = harness.fixture.debugElement.query(By.directive(JobPage)).componentInstance as {
      job: { value(): JobResponse | undefined };
    };
    return page.job.value()?.version;
  }

  /** The row button of an expense, found by its name ("Fuel, $15.00"). */
  function rowButton(name: string): HTMLElement {
    const found = named(part(), name);
    if (!found) {
      throw new Error(`No row "${name}"`);
    }
    return found;
  }

  async function openRow(name: string): Promise<void> {
    await tap(part(), name);
  }

  function confirm(): HTMLElement | null {
    return (
      [...root().querySelectorAll<HTMLElement>('[role="alertdialog"]')].find(
        (candidate) => accessibleName(candidate) === 'Delete this expense?',
      ) ?? null
    );
  }

  describe('opening', () => {
    it('a tap on a row opens "Edit expense" with its values and Delete', async () => {
      await open(jobWithExpenses());

      await openRow('Fuel, $15.00');

      expect(accessibleName(openSheet())).toBe('Edit expense');
      expect(field('Expense name').value).toBe('Fuel');
      expect(field('Amount').value).toBe('15.00');
      expect(named(openSheet(), 'Delete expense')).not.toBeNull();
    });

    it.each([
      ['Active', {}],
      ['Completed', { status: JobStatus.Completed, paidOn: '2026-11-24', canBeDeleted: false }],
      ['Canceled', { status: JobStatus.Canceled, canceledOn: '2026-11-24', canBeDeleted: false }],
    ])('works on a %s Job', async (_, overrides) => {
      await open(jobWithExpenses(overrides));

      await openRow('Mulch, 12 bags, $60.00');

      expect(accessibleName(openSheet())).toBe('Edit expense');
      expect(field('Expense name').value).toBe('Mulch, 12 bags');
    });
  });

  describe('Save', () => {
    it('changes the row and the Total at once, once, with the Expense version, no toast, no second read, version + 1, the focus on the row', async () => {
      await open(jobWithExpenses());
      updateExpense.mockReturnValue(
        of({ ...FUEL, name: 'Fuel and oil', amount: 22.5, version: 1 }),
      );
      const toast = toastSpy();

      await openRow('Fuel, $15.00');
      await typeName('  Fuel and oil ');
      await typeAmount('22.50');
      await save();

      expect(updateExpense).toHaveBeenCalledOnce();
      expect(updateExpense).toHaveBeenCalledWith(ID, 'x-2', {
        name: 'Fuel and oil',
        amount: 22.5,
        version: 0,
      });
      expect(sheet()).toBeNull();
      expect(rows()).toEqual(['Mulch, 12 bags $60.00', 'Fuel and oil $22.50', 'Total $82.50']);
      expect(get).toHaveBeenCalledOnce();
      expect(toast).not.toHaveBeenCalled();
      expect(heldJobVersion()).toBe(1);
      expect(document.activeElement).toBe(rowButton('Fuel and oil, $22.50'));
    });

    it('the Total is worked out in whole cents', async () => {
      await open(
        jobWithExpenses({ expenses: [MULCH, { ...FUEL, amount: 0.1 }], expensesTotal: 60.1 }),
      );
      updateExpense.mockReturnValue(of({ ...FUEL, amount: 0.2, version: 1 }));

      await openRow('Fuel, $0.10');
      await typeAmount('0.20');
      await save();

      expect(rows().at(-1)).toBe('Total $60.20');
    });

    it('with no change closes at once and sends nothing', async () => {
      await open(jobWithExpenses());

      await openRow('Fuel, $15.00');
      await save();

      expect(updateExpense).not.toHaveBeenCalled();
      expect(sheet()).toBeNull();
      expect(heldJobVersion()).toBe(0);
    });

    it('409 shows Reload, and Reload reads the Job again', async () => {
      await open(jobWithExpenses());
      updateExpense.mockReturnValue(
        throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
      );

      await openRow('Fuel, $15.00');
      await typeName('Fuel and oil');
      await save();
      expect(text(openSheet())).toContain(CHANGED);
      get.mockReturnValue(of(jobWithExpenses({ version: 3 })));
      await tap(openSheet(), 'Reload');

      expect(sheet()).toBeNull();
      expect(get).toHaveBeenCalledTimes(2);
    });

    it('404 closes the sheet and reads the Job again; a deleted Job shows "This job no longer exists."', async () => {
      await open(jobWithExpenses());
      updateExpense.mockReturnValue(
        throwError(() => problem(404, ApiProblemDetailsCode.Resource_not_found)),
      );
      get.mockReturnValue(throwError(() => problem(404, ApiProblemDetailsCode.Resource_not_found)));

      await openRow('Fuel, $15.00');
      await typeName('Fuel and oil');
      await save();

      expect(sheet()).toBeNull();
      expect(get).toHaveBeenCalledTimes(2);
      expect(text(root())).toContain(NOT_FOUND);
    });

    it('with no signal keeps the sheet and the values', async () => {
      await open(jobWithExpenses());
      updateExpense.mockReturnValue(throwError(NO_SIGNAL));

      await openRow('Fuel, $15.00');
      await typeName('Fuel and oil');
      await save();

      expect(sheet()).not.toBeNull();
      expect(field('Expense name').value).toBe('Fuel and oil');
      expect(rows()).toEqual(['Mulch, 12 bags $60.00', 'Fuel $15.00', 'Total $75.00']);
    });
  });

  describe('Delete', () => {
    async function askDelete(name = 'Fuel, $15.00'): Promise<void> {
      await openRow(name);
      await tap(openSheet(), 'Delete expense');
    }

    it('removes the row and changes the Total at once, with the Expense version, no toast, no second read, version + 1, the focus on Add expense', async () => {
      await open(jobWithExpenses());
      deleteExpense.mockReturnValue(of(undefined));
      const toast = toastSpy();

      await askDelete();
      await tap(confirm()!, 'Delete');
      await new Promise((resolve) => setTimeout(resolve, 0));
      await settle();

      expect(deleteExpense).toHaveBeenCalledOnce();
      expect(deleteExpense).toHaveBeenCalledWith(ID, 'x-2', 0);
      expect(sheet()).toBeNull();
      expect(rows()).toEqual(['Mulch, 12 bags $60.00', 'Total $60.00']);
      expect(get).toHaveBeenCalledOnce();
      expect(toast).not.toHaveBeenCalled();
      expect(heldJobVersion()).toBe(1);
      expect(document.activeElement).toBe(addExpenseButton());
    });

    it('the only expense brings back "No expenses yet."', async () => {
      await open(job({ hasExpenses: true, expenses: [FUEL], expensesTotal: 15 }));
      deleteExpense.mockReturnValue(of(undefined));

      await askDelete();
      await tap(confirm()!, 'Delete');
      await new Promise((resolve) => setTimeout(resolve, 0));
      await settle();

      expect(text(part())).toBe('Expenses No expenses yet. Add expense');
    });

    it('Keep sends nothing and leaves the sheet open', async () => {
      await open(jobWithExpenses());

      await askDelete();
      await tap(confirm()!, 'Keep');

      expect(confirm()).toBeNull();
      expect(sheet()).not.toBeNull();
      expect(deleteExpense).not.toHaveBeenCalled();
    });

    it('404 closes the sheet and reads the Job again, with no local removal', async () => {
      await open(jobWithExpenses());
      deleteExpense.mockReturnValue(
        throwError(() => problem(404, ApiProblemDetailsCode.Resource_not_found)),
      );
      get.mockReturnValue(
        of(jobWithExpenses({ expenses: [MULCH], expensesTotal: 60, version: 2 })),
      );

      await askDelete();
      await tap(confirm()!, 'Delete');
      await new Promise((resolve) => setTimeout(resolve, 0));
      await settle();

      expect(sheet()).toBeNull();
      expect(get).toHaveBeenCalledTimes(2);
      expect(rows()).toEqual(['Mulch, 12 bags $60.00', 'Total $60.00']);
      expect(heldJobVersion()).toBe(2);
    });

    it('with no signal keeps the sheet open with the red banner', async () => {
      await open(jobWithExpenses());
      deleteExpense.mockReturnValue(throwError(NO_SIGNAL));

      await askDelete();
      await tap(confirm()!, 'Delete');
      await new Promise((resolve) => setTimeout(resolve, 0));
      await settle();

      expect(confirm()).toBeNull();
      expect(sheet()).not.toBeNull();
      expect(text(openSheet())).toContain(SAVE_NETWORK_ERROR_MESSAGE.split('.')[0]);
      expect(rows()).toEqual(['Mulch, 12 bags $60.00', 'Fuel $15.00', 'Total $75.00']);
    });
  });

  describe('edge cases of the Job on screen', () => {
    /** Takes an expense out of the Job the page holds, as a read that finished while the sheet was open would. */
    function dropFromScreen(id: string): void {
      const page = harness.fixture.debugElement.query(By.directive(JobPage)).componentInstance as {
        job: { value(): JobResponse | undefined; set(value: JobResponse): void };
      };
      const current = page.job.value()!;
      page.job.set({ ...current, expenses: current.expenses.filter((e) => e.id !== id) });
      harness.detectChanges();
    }

    it('a tap on a row does nothing while the Job is read again', async () => {
      await open(jobWithExpenses());
      const page = harness.fixture.debugElement.query(By.directive(JobPage));
      const answer = new Subject<JobResponse>();
      get.mockReturnValue(answer);
      (page.componentInstance as unknown as { reload(): void }).reload();
      harness.detectChanges();

      rowButton('Fuel, $15.00').click();
      harness.detectChanges();

      expect(sheet()).toBeNull();

      answer.next(jobWithExpenses());
      answer.complete();
      await settle();
      expect(sheet()).toBeNull();
    });

    it('a Save whose row is no longer in the Job closes the sheet and reads the Job again, with no merge', async () => {
      await open(jobWithExpenses());
      updateExpense.mockReturnValue(of({ ...FUEL, amount: 22.5, version: 1 }));
      get.mockReturnValue(
        of(jobWithExpenses({ expenses: [MULCH], expensesTotal: 60, version: 3 })),
      );

      await openRow('Fuel, $15.00');
      dropFromScreen('x-2');
      await typeAmount('22.50');
      await save();
      await new Promise((resolve) => setTimeout(resolve, 0));
      await settle();

      expect(sheet()).toBeNull();
      expect(get).toHaveBeenCalledTimes(2);
      expect(rows()).toEqual(['Mulch, 12 bags $60.00', 'Total $60.00']);
      expect(heldJobVersion()).toBe(3);
    });

    it('a Delete whose row is no longer in the Job closes the sheet and reads the Job again, with no new version', async () => {
      await open(jobWithExpenses());
      deleteExpense.mockReturnValue(of(undefined));
      get.mockReturnValue(
        of(jobWithExpenses({ expenses: [MULCH], expensesTotal: 60, version: 3 })),
      );

      await openRow('Fuel, $15.00');
      dropFromScreen('x-2');
      await tap(openSheet(), 'Delete expense');
      await tap(confirm()!, 'Delete');
      await new Promise((resolve) => setTimeout(resolve, 0));
      await settle();

      expect(sheet()).toBeNull();
      expect(get).toHaveBeenCalledTimes(2);
      expect(heldJobVersion()).toBe(3);
    });
  });

  describe('Back', () => {
    it('Back with a change asks "Discard changes?" and keeps the sheet', async () => {
      await open(jobWithExpenses());
      await openRow('Fuel, $15.00');
      await typeName('Fuel and oil');

      location.back();
      await settleAfterBack();

      const dialog = openSheet().querySelector<HTMLElement>('[role="alertdialog"]');
      expect(dialog).not.toBeNull();
      expect(accessibleName(dialog!)).toBe('Discard changes?');
      expect(url()).toBe(`/jobs/${ID}`);
    });

    it('Back with no change closes the sheet, and the next Back leaves the Job', async () => {
      await harness.navigateByUrl('/customers');
      await open(jobWithExpenses());
      await openRow('Fuel, $15.00');

      location.back();
      await settleAfterBack();
      expect(sheet()).toBeNull();
      expect(url()).toBe(`/jobs/${ID}`);

      location.back();
      await settleAfterBack();
      expect(url()).toBe('/customers');
    });

    it('Back with "Delete this expense?" open closes the dialog only', async () => {
      await open(jobWithExpenses());
      await openRow('Fuel, $15.00');
      await tap(openSheet(), 'Delete expense');

      location.back();
      await settleAfterBack();

      expect(confirm()).toBeNull();
      expect(sheet()).not.toBeNull();
      expect(url()).toBe(`/jobs/${ID}`);
    });
  });

  it('Cancel with no change puts the focus back on the row', async () => {
    await open(jobWithExpenses());
    await openRow('Fuel, $15.00');

    await tap(openSheet(), 'Cancel');

    expect(sheet()).toBeNull();
    expect(document.activeElement).toBe(rowButton('Fuel, $15.00'));
  });
});
