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
  AddExpenseRequest,
  ApiProblemDetailsCode,
  ExpenseResponse,
  JobResponse,
  JobStatus,
  SwaggerException,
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
 * Expenses on the Job screen (Design Note 6.1-T2; layouts `job_no_expenses`, `job_with_expenses`, `add_expense`): the
 * real page with the real header, Expenses part and Add expense sheet, the server stubbed at `JobService`. After a
 * Save the page puts the answer into the Job on screen (decision 1): the row at the bottom, the Total added in whole
 * cents, `version` + 1, and no second read. `409` and `404` as Add visit (decision 3); `expense.too_many` closes the
 * sheet and reads the Job again (decision 4). "Now" is Wed, 11/25/2026, 9:00 AM.
 */

const NOW: VisitNow = { date: '2026-11-25', time: '09:00' };
const ID = 'job-1';
const TAB = { label: 'Jobs', icon: 'jobs', order: 2 };
const CHANGED = ERROR_MESSAGES[ApiProblemDetailsCode.Resource_changed_elsewhere];
const NOT_FOUND = 'This job no longer exists.';

const MULCH: ExpenseResponse = { id: 'x-1', name: 'Mulch, 12 bags', amount: 60, version: 0 };
const FUEL: ExpenseResponse = { id: 'x-2', name: 'Fuel', amount: 15, version: 0 };
const DUMPSTER: ExpenseResponse = { id: 'x-3', name: 'Dumpster rental', amount: 1240, version: 0 };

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
  let addExpense: ReturnType<
    typeof vi.fn<(id: string, body: AddExpenseRequest) => Observable<ExpenseResponse>>
  >;

  const jobsRoutes: Routes = JOBS_ROUTES.map((route) =>
    route.path === '' ? { path: '', title: 'Jobs', component: Other } : route,
  );

  beforeEach(async () => {
    get = vi.fn();
    addExpense = vi.fn();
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
        { provide: JobService, useValue: { get, addExpense } },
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

  /** Opens Add expense and fills it with `name` and `amount`. */
  async function addNew(name = 'Dumpster rental', amount = '1240'): Promise<void> {
    await tap(root(), 'Add expense');
    await typeName(name);
    await typeAmount(amount);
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

  describe('the part', () => {
    it('comes after the Invoice part, with "No expenses yet." and Add expense', async () => {
      await open();

      const invoice = heading('Invoice');
      const expenses = heading('Expenses');
      expect(invoice).not.toBeNull();
      expect(expenses).not.toBeNull();
      expect(
        invoice!.compareDocumentPosition(expenses!) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(text(part())).toBe('Expenses No expenses yet. Add expense');
    });

    it("shows the Job's expenses in the order given and the Total the server sent", async () => {
      await open(jobWithExpenses());

      expect(rows()).toEqual(['Mulch, 12 bags $60.00', 'Fuel $15.00', 'Total $75.00']);
      expect(addExpenseButton()).not.toBeNull();
    });

    it.each([
      ['Completed', { status: JobStatus.Completed, paidOn: '2026-11-24', canBeDeleted: false }],
      ['Canceled', { status: JobStatus.Canceled, canceledOn: '2026-11-24', canBeDeleted: false }],
    ])('is shown on a %s Job, with Add expense', async (_, overrides) => {
      await open(jobWithExpenses(overrides));

      expect(rows()).toEqual(['Mulch, 12 bags $60.00', 'Fuel $15.00', 'Total $75.00']);
      expect(addExpenseButton()).not.toBeNull();
    });

    it('Add expense opens the New expense sheet over the Job', async () => {
      await open();

      await tap(root(), 'Add expense');

      expect(accessibleName(openSheet())).toBe('New expense');
      expect(text(root())).toContain('Spring cleanup, mulch beds and weekly mowing');
    });

    it.each([
      ['Completed', { status: JobStatus.Completed, paidOn: '2026-11-24', canBeDeleted: false }],
      ['Canceled', { status: JobStatus.Canceled, canceledOn: '2026-11-24', canBeDeleted: false }],
    ])('Add expense on a %s Job adds the expense', async (_, overrides) => {
      await open(job(overrides));
      addExpense.mockReturnValue(of(DUMPSTER));

      await addNew();
      await save();

      expect(addExpense).toHaveBeenCalledWith(ID, { name: 'Dumpster rental', amount: 1240 });
      expect(sheet()).toBeNull();
      expect(rows()).toEqual(['Dumpster rental $1,240.00', 'Total $1,240.00']);
    });
  });

  describe('a valid Save', () => {
    it('sends once, closes the sheet, adds the row at the bottom and changes the Total at once, with no toast and no second read', async () => {
      await open(jobWithExpenses());
      addExpense.mockReturnValue(of(DUMPSTER));
      const toast = toastSpy();

      await addNew('  Dumpster rental  ', '1240');
      await save();

      expect(addExpense).toHaveBeenCalledOnce();
      expect(addExpense).toHaveBeenCalledWith(ID, { name: 'Dumpster rental', amount: 1240 });
      expect(sheet()).toBeNull();
      expect(rows()).toEqual([
        'Mulch, 12 bags $60.00',
        'Fuel $15.00',
        'Dumpster rental $1,240.00',
        'Total $1,315.00',
      ]);
      expect(get).toHaveBeenCalledOnce();
      expect(toast).not.toHaveBeenCalled();
      // The focus goes back to Add expense, which opened the sheet.
      expect(document.activeElement).toBe(addExpenseButton());
    });

    it('the first expense takes the place of "No expenses yet."', async () => {
      await open();
      addExpense.mockReturnValue(of(DUMPSTER));

      await addNew();
      await save();

      expect(text(part())).not.toContain('No expenses yet.');
      expect(rows()).toEqual(['Dumpster rental $1,240.00', 'Total $1,240.00']);
    });

    it('adds the Total in whole cents: $0.10 and $0.20 make $0.30', async () => {
      await open(
        job({
          hasExpenses: true,
          expenses: [{ id: 'x-1', name: 'Washer', amount: 0.1, version: 0 }],
          expensesTotal: 0.1,
        }),
      );
      addExpense.mockReturnValue(of({ id: 'x-2', name: 'Nut', amount: 0.2, version: 0 }));

      await addNew('Nut', '0.20');
      await save();

      expect(rows().at(-1)).toBe('Total $0.30');
    });

    it('raises the version of the Job on screen by one, as the server does', async () => {
      await open(jobWithExpenses({ version: 4 }));
      addExpense.mockReturnValue(of(DUMPSTER));

      await addNew();
      await save();

      expect(heldJobVersion()).toBe(5);
    });

    it('keeps the version of the Job when the Save fails', async () => {
      await open(jobWithExpenses({ version: 4 }));
      addExpense.mockReturnValue(throwError(NO_SIGNAL));

      await addNew();
      await save();

      expect(heldJobVersion()).toBe(4);
      expect(openSheet().querySelector('app-banner')).not.toBeNull();
      expect(text(openSheet())).toContain(SAVE_NETWORK_ERROR_MESSAGE);
      expect(rows()).toEqual(['Mulch, 12 bags $60.00', 'Fuel $15.00', 'Total $75.00']);
    });
  });

  describe('failures', () => {
    it('expense.too_many closes the sheet and reads the Job again, with no banner', async () => {
      await open(jobWithExpenses());
      addExpense.mockReturnValue(
        throwError(() =>
          problem(400, ApiProblemDetailsCode.Validation_failed, [
            { field: 'expenses', code: ApiProblemDetailsCode.Expense_too_many },
          ]),
        ),
      );

      await addNew();
      get.mockReturnValue(
        of(jobWithExpenses({ expenses: [MULCH, FUEL, DUMPSTER], expensesTotal: 1315, version: 3 })),
      );
      await save();

      expect(sheet()).toBeNull();
      expect(get).toHaveBeenCalledTimes(2);
      expect(root().querySelector('app-banner')).toBeNull();
      expect(rows()).toEqual([
        'Mulch, 12 bags $60.00',
        'Fuel $15.00',
        'Dumpster rental $1,240.00',
        'Total $1,315.00',
      ]);
      expect(heldJobVersion()).toBe(3);
    });

    it('a 404 closes the sheet and reads the Job again, which says "This job no longer exists."', async () => {
      await open(jobWithExpenses());
      addExpense.mockReturnValue(
        throwError(() => problem(404, ApiProblemDetailsCode.Resource_not_found)),
      );

      await addNew();
      get.mockReturnValue(throwError(() => problem(404, ApiProblemDetailsCode.Resource_not_found)));
      await save();

      expect(sheet()).toBeNull();
      expect(get).toHaveBeenCalledTimes(2);
      expect(text(root())).toContain(NOT_FOUND);
    });

    it('a 409 shows the amber banner in the sheet, and Reload closes the sheet and reads the Job again', async () => {
      await open(jobWithExpenses());
      addExpense.mockReturnValue(
        throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
      );

      await addNew();
      await save();

      const banner = [...openSheet().querySelectorAll<HTMLElement>('app-banner')].find(
        (candidate) => text(candidate).includes(CHANGED),
      );
      expect(banner, 'the amber banner').toBeDefined();
      expect(banner!.classList).toContain('banner-warning');
      expect(get).toHaveBeenCalledOnce();

      get.mockReturnValue(
        of(jobWithExpenses({ expenses: [MULCH, FUEL, DUMPSTER], expensesTotal: 1315, version: 2 })),
      );
      await tap(banner!, 'Reload');

      expect(sheet()).toBeNull();
      expect(get).toHaveBeenCalledTimes(2);
      expect(rows().at(-1)).toBe('Total $1,315.00');
      expect(heldJobVersion()).toBe(2);
    });

    it('Add expense does nothing while the Job is read again', async () => {
      await open(jobWithExpenses());
      const page = harness.fixture.debugElement.query(By.directive(JobPage));
      expect(page, 'the Job screen').not.toBeNull();
      const answer = new Subject<JobResponse>();
      get.mockReturnValue(answer);
      (page.componentInstance as unknown as { reload(): void }).reload();
      harness.detectChanges();

      const add = addExpenseButton();
      expect(add).not.toBeNull();
      add!.click();
      harness.detectChanges();

      expect(sheet()).toBeNull();

      answer.next(jobWithExpenses());
      answer.complete();
      await settle();
      expect(sheet()).toBeNull();
    });
  });

  describe('Back', () => {
    it('Back with nothing typed closes the sheet and stays on the Job, and the next Back leaves the Job', async () => {
      await harness.navigateByUrl('/customers');
      await open();
      await tap(root(), 'Add expense');
      expect(sheet()).not.toBeNull();

      location.back();
      await settleAfterBack();

      expect(sheet()).toBeNull();
      expect(url()).toBe(`/jobs/${ID}`);

      location.back();
      await settleAfterBack();

      expect(url()).toBe('/customers');
    });

    it('Back after typing asks "Discard changes?" first and keeps the sheet and what was typed', async () => {
      await open();
      await tap(root(), 'Add expense');
      await typeName('Fuel');

      location.back();
      await settleAfterBack();

      expect(sheet()).not.toBeNull();
      const dialog = openSheet().querySelector<HTMLElement>('[role="alertdialog"]');
      expect(dialog).not.toBeNull();
      expect(accessibleName(dialog!)).toBe('Discard changes?');
      expect(url()).toBe(`/jobs/${ID}`);
      expect(field('Expense name').value).toBe('Fuel');
    });

    it('after a saved expense the sheet has given its history entry back: one Back leaves the Job', async () => {
      await harness.navigateByUrl('/customers');
      await open();
      addExpense.mockReturnValue(of(DUMPSTER));

      await addNew();
      await save();
      location.back();
      await settleAfterBack();

      expect(url()).toBe('/customers');
    });
  });
});
