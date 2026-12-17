import { provideLocationMocks } from '@angular/common/testing';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, RouterOutlet, Routes, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, of } from 'rxjs';
import {
  AddExpenseRequest,
  ExpenseResponse,
  JobResponse,
  JobStatus,
} from '../../../api/generated/api-client';
import { AppHistoryService } from '../../../layout/provider-shell/app-history.service';
import { ScreenHeader } from '../../../layout/provider-shell/screen-header/screen-header';
import { APP_HISTORY } from '../../../shared/history/app-history';
import { VISIT_NOW, VisitNow } from '../../../shared/time/visit-now';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { JobService } from '../job.service';
import { JOBS_ROUTES } from '../jobs.routes';
import { accessibleName, findDialogIn, text } from '../jobs.testing';

/*
 * More of Expenses on the Job screen (Design Note 6.1-T2), set up as `job-page-expenses.spec.ts` and
 * `job-page-delete.spec.ts`: the merge after a Save also sets `hasExpenses`, so "Delete this job?" warns about the
 * expenses with no second read (decision 1); and Cancel on an empty Add expense sheet gives the focus back to Add
 * expense.
 */

const NOW: VisitNow = { date: '2026-11-25', time: '09:00' };
const ID = 'job-1';
const DESCRIPTION = 'Spring cleanup, mulch beds and weekly mowing';
const TAB = { label: 'Jobs', icon: 'jobs', order: 2 };
const DELETE_TITLE = 'Delete this job?';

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
    hasExpenses: false,
    expenses: [],
    expensesTotal: 0,
    ...overrides,
  };
}

/** Stands in for `ProviderShell`: the real header over the routed screen. */
@Component({
  selector: 'app-expenses-more-host',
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
  selector: 'app-expenses-more-other',
  template: '<p>Other screen</p>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Other {}

describe('JobPage: Expenses (merge and focus)', () => {
  let harness: RouterTestingHarness;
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
            children: [{ path: 'jobs', data: { tab: TAB }, children: jobsRoutes }],
          },
        ]),
        { provide: JobService, useValue: { get, addExpense, visitsOn: () => of([]) } },
        { provide: VISIT_NOW, useValue: () => NOW },
      ],
    });
    TestBed.inject(Router).setUpLocationChangeListener();
    harness = await RouterTestingHarness.create();
  });

  function root(): HTMLElement {
    return harness.routeNativeElement!;
  }

  async function settle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      harness.detectChanges();
      await harness.fixture.whenStable();
    }
  }

  async function open(loaded: JobResponse): Promise<void> {
    get.mockReturnValue(of(loaded));
    await harness.navigateByUrl(`/jobs/${ID}`);
    await settle();
  }

  function named(scope: ParentNode | null, name: string): HTMLElement | null {
    return (
      [...(scope?.querySelectorAll<HTMLElement>('a, button') ?? [])].find(
        (candidate) => accessibleName(candidate) === name,
      ) ?? null
    );
  }

  async function tap(element: HTMLElement | null, name: string): Promise<void> {
    expect(element, name).not.toBeNull();
    element!.click();
    await settle();
  }

  function sheet(): HTMLElement | null {
    return root().querySelector<HTMLElement>('app-expense-sheet [role="dialog"]');
  }

  function field(name: string): HTMLInputElement {
    const found = [...(sheet()?.querySelectorAll<HTMLInputElement>('input') ?? [])].find(
      (candidate) => accessibleName(candidate).startsWith(name),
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

  function deleteDialog(): HTMLElement | null {
    return (
      [...document.querySelectorAll<HTMLElement>('[role="alertdialog"]')].find(
        (candidate) => accessibleName(candidate) === DELETE_TITLE,
      ) ?? null
    );
  }

  it('after a saved first expense, "Delete this job?" says its expenses will be deleted too, with no second read', async () => {
    await open(job());
    addExpense.mockReturnValue(of(DUMPSTER));

    await tap(named(root(), 'Add expense'), 'Add expense');
    await typeName('Dumpster rental');
    await typeAmount('1240');
    await tap(named(sheet(), 'Save'), 'Save');
    await new Promise((resolve) => setTimeout(resolve, 0));
    await settle();
    expect(sheet()).toBeNull();

    await tap(named(root().querySelector('app-screen-header'), 'More actions'), 'More actions');
    await tap(named(findDialogIn(document, DESCRIPTION), 'Delete job'), 'Delete job in the menu');

    const dialog = deleteDialog();
    expect(dialog, DELETE_TITLE).not.toBeNull();
    const described = dialog!.getAttribute('aria-describedby');
    expect(described).not.toBeNull();
    expect(text(document.getElementById(described!)!)).toBe('Its expenses will be deleted too.');
    expect(get).toHaveBeenCalledOnce();
  });

  it('Cancel on an empty Add expense sheet closes it and puts the focus on Add expense', async () => {
    await open(job());

    await tap(named(root(), 'Add expense'), 'Add expense');
    expect(sheet()).not.toBeNull();
    await tap(named(sheet(), 'Cancel'), 'Cancel');

    expect(sheet()).toBeNull();
    expect(document.activeElement).toBe(named(root(), 'Add expense'));
  });
});
