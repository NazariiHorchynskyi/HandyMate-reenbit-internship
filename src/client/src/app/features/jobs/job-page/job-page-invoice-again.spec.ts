import { provideLocationMocks } from '@angular/common/testing';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router, RouterOutlet, Routes, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import {
  ApiFieldErrorCode,
  ApiProblemDetailsCode,
  EstimateStatus,
  EstimateSummaryResponse,
  InvoiceResponse,
  InvoiceStatus,
  InvoiceSummaryResponse,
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
import { accessibleName, findDialogIn, text } from '../jobs.testing';
import { JobPage } from './job-page';

/*
 * Add invoice again on the Job screen (Design Note 5.7/5.8-T2, decisions 1 and 4; layouts `job_after_delete` and
 * `invoice_added_again`): an Active Job whose Estimate is Approved and whose Invoice was deleted shows "No invoice
 * yet." with **Add invoice**; a tap makes the Invoice at once from the Estimate (`POST …/invoices/from-estimate`, no
 * form) and opens its screen with "‹ Job" and no toast. A refusal reads the Job again. The server is stubbed at
 * `JobService`; the Invoice screen and the new Invoice form are placeholders.
 *
 * Red by design until the build (5.7/5.8-T2, step 3).
 */

const NOW: VisitNow = { date: '2026-12-10', time: '09:00' };
const ID = 'job-1';
const JOB_URL = `/jobs/${ID}`;
const TAB = { label: 'Jobs', icon: 'jobs', order: 2 };

const APPROVED: EstimateSummaryResponse = {
  id: 'e-1',
  number: 'E-0001',
  status: EstimateStatus.Approved,
  createdOn: '2026-12-01',
  total: 162.43,
  version: 2,
};

const NEW_INVOICE_SUMMARY: InvoiceSummaryResponse = {
  id: 'i-2',
  number: 'I-0002',
  status: InvoiceStatus.Pending,
  createdOn: '2026-12-10',
  subtotal: 155,
  total: 162.43,
  version: 0,
};

function job(overrides: Partial<JobResponse> = {}): JobResponse {
  return {
    id: ID,
    status: JobStatus.Active,
    createdOn: '2026-12-01',
    canceledOn: undefined,
    paidOn: undefined,
    estimate: APPROVED,
    invoice: undefined,
    customer: {
      id: 'c-maple',
      name: 'Maple Grove Townhomes',
      email: 'office@maplegrove.example.com',
      phone: '5550134472',
    },
    address: '418 Cedar Lane, Springfield, IL 62704',
    description: 'Spring cleanup, mulch beds and weekly mowing',
    visits: [],
    version: 4,
    canBeDeleted: false,
    hasDraftDocuments: false,
    hasExpenses: false,
    expenses: [],
    expensesTotal: 0,
    ...overrides,
  };
}

function newInvoice(): InvoiceResponse {
  return {
    id: 'i-2',
    jobId: ID,
    number: 'I-0002',
    status: InvoiceStatus.Pending,
  } as InvoiceResponse;
}

function refusedOnJobId(code: ApiFieldErrorCode): unknown {
  return {
    type: 't',
    title: 'x',
    status: 400,
    code: ApiProblemDetailsCode.Validation_failed,
    errors: [{ field: 'jobId', code }],
  };
}

/** Stands in for `ProviderShell`: the real header over the routed screen. */
@Component({
  selector: 'app-host',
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
  selector: 'app-other',
  template: '<p>Other screen</p>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Other {}

describe('JobPage: Add invoice again from the Approved Estimate', () => {
  let harness: RouterTestingHarness;
  let get: ReturnType<typeof vi.fn<(id: string) => Observable<JobResponse>>>;
  let addAgain: ReturnType<typeof vi.fn<(jobId: string) => Observable<InvoiceResponse>>>;
  let cancel: ReturnType<typeof vi.fn<(id: string, version: number) => Observable<JobResponse>>>;

  const jobsRoutes: Routes = JOBS_ROUTES.map((route) =>
    route.path === '' ? { path: '', title: 'Jobs', component: Other } : route,
  );

  beforeEach(async () => {
    get = vi.fn(() => of(job()));
    addAgain = vi.fn(() => of(newInvoice()));
    cancel = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideLocationMocks(),
        provideRouter([
          {
            path: '',
            component: Host,
            children: [
              {
                path: 'jobs/:jobId/estimates',
                children: [{ path: '**', title: 'Estimate screen', component: Other }],
              },
              {
                path: 'jobs/:jobId/invoices',
                children: [
                  { path: 'new', title: 'New invoice', component: Other },
                  { path: ':id', title: 'Invoice screen', component: Other },
                ],
              },
              { path: 'jobs', data: { tab: TAB }, children: jobsRoutes },
            ],
          },
        ]),
        { provide: JobService, useValue: { get, cancel, addInvoiceFromEstimate: addAgain } },
        { provide: VISIT_NOW, useValue: () => NOW },
      ],
    });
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

  async function open(): Promise<void> {
    await harness.navigateByUrl(JOB_URL);
    await settle();
  }

  function controls(name: string): HTMLElement[] {
    return [...root().querySelectorAll<HTMLElement>('a, button')].filter((candidate) =>
      accessibleName(candidate).startsWith(name),
    );
  }

  /** The control in `scope` named exactly `name`. */
  function named(scope: ParentNode | null, name: string): HTMLElement | null {
    return (
      [...(scope?.querySelectorAll<HTMLElement>('a, button') ?? [])].find(
        (candidate) => accessibleName(candidate) === name,
      ) ?? null
    );
  }

  /** Taps the control; a missing one fails here, by name, not with a TypeError. */
  async function tap(element: HTMLElement | null, name: string): Promise<void> {
    expect(element, name).not.toBeNull();
    element!.click();
    await settle();
  }

  /** **Add invoice**: a missing one fails the test on an assertion, not on a null. */
  function addInvoice(): HTMLElement {
    const found = controls('Add invoice');
    expect(found, 'Add invoice').toHaveLength(1);
    return found[0];
  }

  /** The Job screen, for a read of the Job that no control on it starts. */
  function page(): { job: { reload(): boolean } } {
    return harness.fixture.debugElement.query(By.directive(JobPage)).componentInstance as {
      job: { reload(): boolean };
    };
  }

  /** The toast of the host, which stands in for the shell and outlives the Job screen. */
  function toast(): unknown {
    const host = harness.fixture.debugElement.query(By.directive(Host));
    return host.injector.get(ToastService).toast();
  }

  it('an Active Job with an Approved Estimate and no Invoice shows "No invoice yet." and Add invoice, with the Estimate still Approved', async () => {
    await open();

    expect(text(root())).toContain('No invoice yet.');
    expect(controls('Add invoice')).toHaveLength(1);
    const estimateRow = controls('Estimate E-0001');
    expect(estimateRow).toHaveLength(1);
    expect(text(estimateRow[0])).toContain('Approved');
  });

  it('Add invoice sends from-estimate once for this Job, with nothing to type, and opens the new Invoice with the return target "‹ Job"', async () => {
    await open();

    addInvoice().click();
    await settle();

    expect(addAgain).toHaveBeenCalledExactlyOnceWith(ID);
    expect(url()).toBe(`${JOB_URL}/invoices/i-2`);
    expect(TestBed.inject(Router).lastSuccessfulNavigation()?.extras.state).toEqual({
      returnTarget: { label: 'Job', url: JOB_URL },
    });
    expect(text(root())).not.toContain('New invoice');
    expect(toast()).toBeNull();
  });

  it('a second tap while from-estimate is on its way sends nothing more', async () => {
    const answer = new Subject<InvoiceResponse>();
    addAgain.mockReturnValue(answer);
    await open();

    const add = addInvoice();
    add.click();
    add.click();
    harness.detectChanges();

    expect(addAgain).toHaveBeenCalledOnce();

    answer.next(newInvoice());
    answer.complete();
    await settle();
    expect(url()).toBe(`${JOB_URL}/invoices/i-2`);
  });

  it('Back from the new Invoice shows the Job read again, with the Invoice row and no Add invoice', async () => {
    await open();
    get.mockReturnValue(of(job({ invoice: NEW_INVOICE_SUMMARY })));

    addInvoice().click();
    await settle();
    await harness.navigateByUrl(JOB_URL);
    await settle();

    expect(controls('Invoice I-0002')).toHaveLength(1);
    expect(controls('Add invoice')).toHaveLength(0);
  });

  it.each([
    [
      'invoice.already_exists (409)',
      { type: 't', title: 'x', status: 409, code: ApiProblemDetailsCode.Invoice_already_exists },
    ],
    [
      'invoice.estimate_not_approved',
      refusedOnJobId(ApiFieldErrorCode.Invoice_estimate_not_approved),
    ],
    ['job.locked', refusedOnJobId(ApiFieldErrorCode.Job_locked)],
    ['job.completed_locked', refusedOnJobId(ApiFieldErrorCode.Job_completed_locked)],
    [
      'resource.changed_elsewhere (409)',
      {
        type: 't',
        title: 'x',
        status: 409,
        code: ApiProblemDetailsCode.Resource_changed_elsewhere,
      },
    ],
    [
      'resource.not_found (404)',
      { type: 't', title: 'x', status: 404, code: ApiProblemDetailsCode.Resource_not_found },
    ],
    ['a bare 400 (no problem body)', new SwaggerException('x', 400, '', {}, null)],
  ])(
    'a refusal with %s reads the Job again and stays on it, with no Invoice screen',
    async (_, refusal) => {
      addAgain.mockReturnValue(throwError(() => refusal));
      await open();
      const reads = get.mock.calls.length;
      get.mockReturnValue(of(job({ invoice: NEW_INVOICE_SUMMARY })));

      addInvoice().click();
      await settle();

      expect(url()).toBe(JOB_URL);
      expect(get.mock.calls.length).toBeGreaterThan(reads);
      expect(controls('Invoice I-0002')).toHaveLength(1);
    },
  );

  it('with no signal shows "Couldn\'t save" with Try again, as Cancel job does, and stays; Try again sends again and opens the new Invoice', async () => {
    addAgain
      .mockReturnValueOnce(throwError(() => new SwaggerException('x', 0, '', {}, null)))
      .mockReturnValueOnce(of(newInvoice()));
    await open();
    const reads = get.mock.calls.length;

    addInvoice().click();
    await settle();

    expect(url()).toBe(JOB_URL);
    expect(text(root())).toContain("Couldn't save. Check your signal and try again.");
    expect(get.mock.calls.length).toBe(reads);
    expect(controls('Add invoice')).toHaveLength(1);

    const tryAgain = controls('Try again');
    expect(tryAgain).toHaveLength(1);
    tryAgain[0].click();
    await settle();

    expect(addAgain).toHaveBeenCalledTimes(2);
    expect(url()).toBe(`${JOB_URL}/invoices/i-2`);
  });

  // Review of #569: Try again must not do nothing (and keep the banner) when the Job read meanwhile takes no Add
  // invoice again, nor open the empty form when its Estimate is gone.
  it.each([
    ['now has its Invoice', job({ invoice: NEW_INVOICE_SUMMARY })],
    ['now has no Estimate', job({ estimate: undefined })],
  ])(
    'Try again when the Job read again meanwhile %s: the banner goes, the Job is read again, nothing is sent and no form opens',
    async (_, readAgain) => {
      addAgain.mockReturnValue(throwError(() => new SwaggerException('x', 0, '', {}, null)));
      await open();
      addInvoice().click();
      await settle();
      expect(text(root())).toContain("Couldn't save.");

      // A read of the Job that keeps the banner, as after a Visit answered with `404`.
      get.mockReturnValue(of(readAgain));
      page().job.reload();
      await settle();
      const reads = get.mock.calls.length;

      const tryAgain = controls('Try again');
      expect(tryAgain).toHaveLength(1);
      tryAgain[0].click();
      await settle();

      expect(text(root())).not.toContain("Couldn't save.");
      expect(addAgain).toHaveBeenCalledOnce();
      expect(get.mock.calls.length).toBeGreaterThan(reads);
      expect(url()).toBe(JOB_URL);
    },
  );

  // Review of #569: Add invoice shows that it works while from-estimate is on its way, as the banners' buttons do.
  it('while from-estimate is on its way Add invoice has aria-busy and a spinner; after the answer neither', async () => {
    const answer = new Subject<InvoiceResponse>();
    addAgain.mockReturnValue(answer);
    await open();
    expect(addInvoice().getAttribute('aria-busy')).toBeNull();
    expect(addInvoice().querySelector('app-spinner')).toBeNull();

    addInvoice().click();
    harness.detectChanges();

    expect(addInvoice().getAttribute('aria-busy')).toBe('true');
    expect(addInvoice().querySelector('app-spinner')).not.toBeNull();

    answer.error(new SwaggerException('x', 0, '', {}, null));
    await settle();

    expect(addInvoice().getAttribute('aria-busy')).toBeNull();
    expect(addInvoice().querySelector('app-spinner')).toBeNull();
  });

  // Review of #569: the spinner is Add invoice's own; another Job action on its way does not show it.
  it('Try again after Cancel job failed with no signal: while the cancel is on its way Add invoice has no spinner and no aria-busy', async () => {
    const retried = new Subject<JobResponse>();
    cancel
      .mockReturnValueOnce(throwError(() => new SwaggerException('x', 0, '', {}, null)))
      .mockReturnValueOnce(retried);
    await open();

    const header = root().querySelector<HTMLElement>('app-screen-header');
    await tap(named(header, 'More actions'), 'More actions');
    await tap(
      named(findDialogIn(document, job().description), 'Cancel job'),
      'Cancel job in the menu',
    );
    await tap(
      named(document.querySelector('[role="alertdialog"]'), 'Cancel job'),
      'Cancel job in the dialog',
    );
    expect(text(root())).toContain("Couldn't save.");

    await tap(named(root(), 'Try again'), 'Try again');

    expect(cancel).toHaveBeenCalledTimes(2);
    expect(addInvoice().getAttribute('aria-busy')).toBeNull();
    expect(addInvoice().querySelector('app-spinner')).toBeNull();

    retried.error(new SwaggerException('x', 0, '', {}, null));
    await settle();
  });

  it('a Job with no Estimate still opens the new Invoice form and never calls from-estimate', async () => {
    get.mockReturnValue(of(job({ estimate: undefined })));
    await open();

    addInvoice().click();
    await settle();

    expect(url()).toBe(`${JOB_URL}/invoices/new`);
    expect(addAgain).not.toHaveBeenCalled();
  });

  it.each([EstimateStatus.Draft, EstimateStatus.NotApproved])(
    'a Job whose Estimate is %s shows no Add invoice',
    async (status) => {
      get.mockReturnValue(of(job({ estimate: { ...APPROVED, status } })));
      await open();

      expect(controls('Add invoice')).toHaveLength(0);
    },
  );

  it('a 500 shows "Couldn\'t save" with Try again, as no signal does, and stays on the Job with no new read', async () => {
    addAgain.mockReturnValue(
      throwError(() => ({
        type: 't',
        title: 'x',
        status: 500,
        code: ApiProblemDetailsCode.Server_unexpected,
      })),
    );
    await open();
    const reads = get.mock.calls.length;

    addInvoice().click();
    await settle();

    expect(url()).toBe(JOB_URL);
    expect(text(root())).toContain("Couldn't save. Check your signal and try again.");
    expect(controls('Try again')).toHaveLength(1);
    expect(get.mock.calls.length).toBe(reads);
    expect(controls('Add invoice')).toHaveLength(1);
  });
});
