import { provideLocationMocks } from '@angular/common/testing';
import { ChangeDetectionStrategy, Component, EnvironmentProviders, Provider } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, RouterOutlet, Routes, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { ExpenseResponse, JobResponse, JobStatus } from '../../../api/generated/api-client';
import { AppHistoryService } from '../../../layout/provider-shell/app-history.service';
import { ScreenHeader } from '../../../layout/provider-shell/screen-header/screen-header';
import { APP_HISTORY } from '../../../shared/history/app-history';
import { VISIT_NOW, VisitNow } from '../../../shared/time/visit-now';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { JobService } from '../job.service';
import { JOBS_ROUTES } from '../jobs.routes';
import { accessibleName, findDialogIn, text } from '../jobs.testing';

/*
 * For the specs of the Expenses fold and the Profit on the Job screen (Design Note 6.3/6.4/6.5-T1): the real page with
 * the real header, Expenses part, Profit part and expense sheet, the server stubbed at `JobService`. "Now" is Wed,
 * 11/25/2026, 9:00 AM.
 */

const NOW: VisitNow = { date: '2026-11-25', time: '09:00' };
const TAB = { label: 'Jobs', icon: 'jobs', order: 2 };
const DESCRIPTION = 'Spring cleanup, mulch beds and weekly mowing';

export const JOB_ID = 'job-1';

/** An Active Job with no documents and `expenses`, their Total as the server sends it. */
export function jobWith(
  expenses: readonly ExpenseResponse[],
  overrides: Partial<JobResponse> = {},
): JobResponse {
  return {
    id: JOB_ID,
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
    description: DESCRIPTION,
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
    hasExpenses: expenses.length > 0,
    expenses: [...expenses],
    expensesTotal: expenses.reduce((sum, expense) => sum + expense.amount, 0),
    ...overrides,
  };
}

/** `count` expenses of $5.00: "Expense 1", the oldest, to "Expense N", the newest. */
export function expenses(count: number): ExpenseResponse[] {
  return Array.from({ length: count }, (_, index) => expense(index + 1));
}

export function expense(number: number, amount = 5): ExpenseResponse {
  return { id: `x-${number}`, name: `Expense ${number}`, amount, version: 0 };
}

/** The server's error body. */
export function problem(
  status: number,
  code: string,
  errors?: { field: string; code: string }[],
): unknown {
  return { type: 't', title: 'x', status, code, errors };
}

/** Stands in for `ProviderShell`: the real header over the routed screen. */
@Component({
  selector: 'app-job-expenses-host',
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
  selector: 'app-job-expenses-other',
  template: '<p>Other screen</p>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Other {}

/** The routes of the app around the Job screen, with `service` in place of `JobService`. */
export function provideJobScreen(
  service: Partial<JobService>,
): (Provider | EnvironmentProviders)[] {
  const jobsRoutes: Routes = JOBS_ROUTES.map((route) =>
    route.path === '' ? { path: '', title: 'Jobs', component: Other } : route,
  );
  return [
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
    { provide: JobService, useValue: service },
    { provide: VISIT_NOW, useValue: () => NOW },
  ];
}

/** The Job screen as a person uses it: everything is found by accessible name and visible text. */
export class JobScreen {
  private constructor(private readonly harness: RouterTestingHarness) {}

  /** After `TestBed.configureTestingModule({ providers: provideJobScreen(…) })`. */
  static async create(): Promise<JobScreen> {
    TestBed.inject(Router).setUpLocationChangeListener();
    return new JobScreen(await RouterTestingHarness.create());
  }

  get root(): HTMLElement {
    return this.harness.routeNativeElement!;
  }

  async go(url: string): Promise<void> {
    await this.harness.navigateByUrl(url);
    await this.settle();
  }

  /** Lets the stubbed answers and the timers of the sheets run; not `whenStable`, which waits for a read still open. */
  async settle(): Promise<void> {
    for (let i = 0; i < 4; i++) {
      this.harness.detectChanges();
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    this.harness.detectChanges();
  }

  /** The Expenses or the Profit part, by its heading. */
  part(heading: 'Expenses' | 'Profit'): HTMLElement {
    const selector = heading === 'Expenses' ? 'app-expenses-part' : 'app-profit-part';
    const part = this.root.querySelector<HTMLElement>(selector);
    if (!part || text(part.querySelector('h2') ?? part) !== heading) {
      throw new Error(`No ${heading} part on the Job screen`);
    }
    return part;
  }

  /** The names of the expenses on screen, from top to bottom. */
  shownExpenses(): string[] {
    return [...this.part('Expenses').querySelectorAll('li .name')].map((name) => text(name));
  }

  /** The Total row: "Total $75.00". */
  total(): string {
    const row = this.part('Expenses').querySelector('.total');
    return row ? text(row) : '';
  }

  /** The button or link named `name`, or `null`. */
  control(name: string, scope: ParentNode = this.root): HTMLElement | null {
    return (
      [...scope.querySelectorAll<HTMLElement>('a, button')].find(
        (candidate) => accessibleName(candidate) === name,
      ) ?? null
    );
  }

  /** Taps the control named `name`; a missing one fails by name. */
  async tap(name: string, scope: ParentNode = this.root): Promise<void> {
    const control = this.control(name, scope);
    if (!control) {
      throw new Error(`No "${name}" in ${text(this.root).slice(0, 300)}`);
    }
    control.click();
    await this.settle();
  }

  /** The accessible name of what has the focus; `null` when it is lost (on `<body>`). */
  focused(): string | null {
    const active = document.activeElement;
    return active === null || active === document.body ? null : accessibleName(active);
  }

  /** The expense sheet, or `null` when it is closed. */
  sheet(): HTMLElement | null {
    return this.root.querySelector<HTMLElement>('app-expense-sheet [role="dialog"]');
  }

  /** **Add expense**, the fields and **Save**. */
  async addExpense(name: string, amount: string): Promise<void> {
    await this.tap('Add expense');
    await this.type('Expense name', name, 'insertText');
    await this.type('Amount', amount, 'insertFromPaste');
    await this.tap('Save', this.openSheet());
  }

  /** A tap on the row named `row` ("Expense 5, $5.00"), a new amount and **Save**. */
  async changeAmount(row: string, amount: string): Promise<void> {
    await this.tap(row);
    await this.type('Amount', amount, 'insertFromPaste');
    await this.tap('Save', this.openSheet());
  }

  /** A tap on the row named `row`, **Delete expense**, and **Delete** in "Delete this expense?". */
  async deleteExpense(row: string): Promise<void> {
    await this.tap(row);
    await this.tap('Delete expense', this.openSheet());
    await this.tap('Delete', this.confirmDialog('Delete this expense?'));
  }

  /** **…** › Cancel job › Cancel job in the dialog. */
  async cancelJob(): Promise<void> {
    await this.tap('More actions');
    await this.tap('Cancel job', findDialogIn(document, DESCRIPTION)!);
    await this.tap('Cancel job', this.confirmDialog('Cancel this job?'));
  }

  /** **…** › Move to Active. */
  async moveToActive(): Promise<void> {
    await this.tap('More actions');
    await this.tap('Move to Active', findDialogIn(document, DESCRIPTION)!);
  }

  private openSheet(): HTMLElement {
    const sheet = this.sheet();
    if (!sheet) {
      throw new Error('The expense sheet is not open');
    }
    return sheet;
  }

  private confirmDialog(name: string): HTMLElement {
    const dialog = [...document.querySelectorAll<HTMLElement>('[role="alertdialog"]')].find(
      (candidate) => accessibleName(candidate) === name,
    );
    if (!dialog) {
      throw new Error(`"${name}" is not open`);
    }
    return dialog;
  }

  /** Types `value` as one change; the money field reads `beforeinput` first, as a paste makes it. */
  private async type(field: string, value: string, inputType: string): Promise<void> {
    const input = [...this.openSheet().querySelectorAll<HTMLInputElement>('input')].find(
      (candidate) => accessibleName(candidate).startsWith(field),
    );
    if (!input) {
      throw new Error(`No field "${field}"`);
    }
    input.dispatchEvent(
      new InputEvent('beforeinput', { bubbles: true, cancelable: true, inputType }),
    );
    input.value = value;
    input.setSelectionRange(value.length, value.length);
    input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType }));
    await this.settle();
  }
}
