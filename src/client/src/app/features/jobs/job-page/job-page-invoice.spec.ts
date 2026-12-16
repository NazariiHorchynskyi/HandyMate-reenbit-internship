import { provideLocationMocks } from '@angular/common/testing';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router, RouterOutlet, Routes, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, Subject, of } from 'rxjs';
import {
  EstimateStatus,
  EstimateSummaryResponse,
  InvoiceStatus,
  InvoiceSummaryResponse,
  JobResponse,
  JobStatus,
} from '../../../api/generated/api-client';
import { AppHistoryService } from '../../../layout/provider-shell/app-history.service';
import { APP_HISTORY } from '../../../shared/history/app-history';
import { ScreenHeader } from '../../../layout/provider-shell/screen-header/screen-header';
import {
  headerBack,
  headerTitle,
} from '../../../layout/provider-shell/screen-header/screen-header.testing';
import { VISIT_NOW, VisitNow } from '../../../shared/time/visit-now';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { InvoicePart } from '../invoice-part/invoice-part';
import { JobService } from '../job.service';
import { JobPage } from './job-page';
import { JOBS_ROUTES } from '../jobs.routes';
import { accessibleName, text } from '../jobs.testing';

/*
 * The Invoice part on the Job screen (Design Note 5.1-T2 tests; layouts `job_with_invoice`,
 * `job_estimate_and_invoice` and `job_no_invoice`), with the real screen header and parts, set up as
 * `job-page-estimate.spec.ts`. The server is stubbed at `JobService.get`. The Invoice screen is the real stub page;
 * the new Invoice form is a placeholder. "Now" is Wed, 11/25/2026, 9:00 AM.
 *
 * Design Note 5.2-T2 (layouts `layouts/invoice-form/job_no_invoice`, `job_no_invoice_estimate`,
 * `job_no_invoice_estimate_rejected`, `job_invoice_no_estimate`): the part is always drawn; with no Invoice it says
 * "No invoice yet." and shows **Add invoice** when `canAddInvoice` (an Active Job with no Estimate and no Invoice).
 * A Job with an Invoice and no Estimate says "No estimate." with no Add estimate.
 *
 * Design Note 5.10-T2 (layouts `job_invoice_rejected`, `job_completed_paid`): the row of a Rejected and of a Paid
 * Invoice, and a Completed Job with the day it was paid on its card.
 */

const NOW: VisitNow = { date: '2026-11-25', time: '09:00' };
const ID = 'job-1';
const TAB = { label: 'Jobs', icon: 'jobs', order: 2 };

const ESTIMATE: EstimateSummaryResponse = {
  id: 'e-1',
  number: 'E-0001',
  status: EstimateStatus.Approved,
  createdOn: '2026-12-01',
  total: 282.43,
  version: 0,
};

const INVOICE: InvoiceSummaryResponse = {
  id: 'i-1',
  number: 'I-0001',
  status: InvoiceStatus.Pending,
  createdOn: '2026-12-08',
  subtotal: 275,
  total: 282.43,
  version: 0,
};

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

describe('JobPage: the Invoice part', () => {
  let harness: RouterTestingHarness;
  let get: ReturnType<typeof vi.fn<(id: string) => Observable<JobResponse>>>;

  const jobsRoutes: Routes = JOBS_ROUTES.map((route) =>
    route.path === '' ? { path: '', title: 'Jobs', component: Other } : route,
  );

  beforeEach(async () => {
    get = vi.fn();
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
                path: 'jobs/:jobId/invoices/new',
                title: 'New invoice',
                component: Other,
              },
              {
                path: 'jobs/:jobId/invoices',
                loadChildren: () =>
                  import('../../invoices/invoices.routes').then((m) => m.INVOICES_ROUTES),
              },
              { path: 'jobs', data: { tab: TAB }, children: jobsRoutes },
            ],
          },
        ]),
        { provide: JobService, useValue: { get } },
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

  async function open(shown: JobResponse): Promise<void> {
    get.mockReturnValue(of(shown));
    await harness.navigateByUrl(`/jobs/${ID}`);
    await settle();
  }

  /** The links and buttons whose accessible name starts with `name`. */
  function controls(name: string): HTMLElement[] {
    return [...root().querySelectorAll<HTMLElement>('a, button')].filter((candidate) =>
      accessibleName(candidate).startsWith(name),
    );
  }

  function heading(name: string): HTMLElement | null {
    return (
      [...root().querySelectorAll<HTMLElement>('h2, h3, [role="heading"]')].find(
        (candidate) => text(candidate) === name,
      ) ?? null
    );
  }

  /** The heading, the texts and the buttons of the part under the heading `name` ("Estimate" or "Invoice"), joined. */
  function part(name: string): string {
    const found = heading(name);
    expect(found, `the heading ${name}`).not.toBeNull();
    const section = found!.closest('section') ?? found!;
    return [...section.querySelectorAll(':scope > h2, :scope > p, :scope > button')]
      .map((line) => text(line))
      .join(' ');
  }

  it('an Active Job with no Estimate and no Invoice shows "No invoice yet." with Add invoice after the Estimate part', async () => {
    await open(job());

    const estimate = heading('Estimate');
    const invoice = heading('Invoice');
    expect(estimate).not.toBeNull();
    expect(invoice).not.toBeNull();
    expect(
      estimate!.compareDocumentPosition(invoice!) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(part('Estimate')).toBe('Estimate No estimate yet. Add estimate');
    expect(part('Invoice')).toBe('Invoice No invoice yet. Add invoice');
    expect(controls('Add invoice')).toHaveLength(1);
    expect(harness.fixture.debugElement.query(By.directive(InvoicePart))).not.toBeNull();
  });

  it('Add invoice opens the new Invoice form of this Job as a new entry', async () => {
    await open(job());

    controls('Add invoice')[0].click();
    await settle();

    expect(url()).toBe(`/jobs/${ID}/invoices/new`);
    expect(TestBed.inject(Router).lastSuccessfulNavigation()?.extras.replaceUrl).toBeFalsy();
  });

  it('Add invoice does nothing while the Job is being read again', async () => {
    await open(job());
    const page = harness.fixture.debugElement.query(By.directive(JobPage));
    expect(page, 'the Job screen').not.toBeNull();
    // A Reload of the Job (as after the Visit sheet's conflict) that has not answered yet.
    const answer = new Subject<JobResponse>();
    get.mockReturnValue(answer);
    (page.componentInstance as unknown as { reload(): void }).reload();
    harness.detectChanges();

    const add = controls('Add invoice');
    expect(add).toHaveLength(1);
    add[0].click();
    // No settle while the read is on its way: the app is not stable until it answers.
    for (let i = 0; i < 3; i++) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }

    expect(url()).toBe(`/jobs/${ID}`);

    answer.next(job());
    answer.complete();
    await settle();
    expect(url()).toBe(`/jobs/${ID}`);
  });

  it.each([EstimateStatus.Draft, EstimateStatus.NotApproved])(
    'a Job with an Estimate (%s) shows "No invoice yet." with no Add invoice',
    async (status) => {
      await open(job({ estimate: { ...ESTIMATE, status } }));

      expect(part('Invoice')).toBe('Invoice No invoice yet.');
      expect(controls('Add invoice')).toHaveLength(0);
      expect(controls('Estimate E-0001')).toHaveLength(1);
    },
  );

  it('a Job with an Invoice and no Estimate shows the Invoice row and "No estimate." with no Add estimate', async () => {
    await open(job({ invoice: INVOICE }));

    expect(controls('Invoice I-0001')).toHaveLength(1);
    expect(part('Estimate')).toBe('Estimate No estimate.');
    expect(controls('Add estimate')).toHaveLength(0);
    expect(controls('Add invoice')).toHaveLength(0);
  });

  it('a Completed and a Canceled Job with no Invoice show "No invoice yet." with no Add invoice', async () => {
    for (const shown of [
      job({ status: JobStatus.Completed, paidOn: '2026-11-24' }),
      job({ status: JobStatus.Canceled, canceledOn: '2026-11-24' }),
    ]) {
      await open(shown);

      expect(part('Invoice'), shown.status).toBe('Invoice No invoice yet.');
      expect(controls('Add invoice'), shown.status).toHaveLength(0);

      await harness.navigateByUrl('/jobs');
      await settle();
    }
  });

  it('with invoice null, as the server sends it, shows "No invoice yet.", the same as undefined', async () => {
    // A Draft Estimate: an Approved one with no Invoice takes Add invoice again (Design Note 5.7/5.8-T2).
    await open(
      job({
        estimate: { ...ESTIMATE, status: EstimateStatus.Draft },
        invoice: null as unknown as undefined,
      }),
    );

    expect(part('Invoice')).toBe('Invoice No invoice yet.');
    expect(controls('Invoice I-0001')).toHaveLength(0);
    expect(controls('Add invoice')).toHaveLength(0);
  });

  it('with an Invoice shows the part after the Estimate part, with its row', async () => {
    await open(job({ estimate: ESTIMATE, invoice: INVOICE }));

    const estimate = heading('Estimate');
    const invoice = heading('Invoice');
    expect(estimate).not.toBeNull();
    expect(invoice).not.toBeNull();
    expect(
      estimate!.compareDocumentPosition(invoice!) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    const rows = controls('Invoice I-0001');
    expect(rows).toHaveLength(1);
    expect(text(rows[0])).toContain('Created 12/08/2026');
    expect(text(rows[0])).toContain('$282.43');
    expect(text(rows[0])).toContain('Pending');
  });

  // An older cached client meets an Invoice status that a newer server added: the screen still opens.
  it('with an Invoice status the client does not know, the Job screen still opens and the row shows "Status unavailable"', async () => {
    await open(
      job({
        estimate: ESTIMATE,
        invoice: { ...INVOICE, status: 'PartiallyPaid' as InvoiceStatus },
      }),
    );

    expect(text(root())).toContain('Spring cleanup, mulch beds and weekly mowing');
    const rows = controls('Invoice I-0001');
    expect(rows).toHaveLength(1);
    expect(text(rows[0])).toContain('Status unavailable');
    expect(controls('Estimate E-0001')).toHaveLength(1);
  });

  it("a tap on the Invoice's row opens its screen, which has the title and ‹ Job", async () => {
    await open(job({ estimate: ESTIMATE, invoice: INVOICE }));

    controls('Invoice I-0001')[0].click();
    await settle();

    expect(url()).toBe(`/jobs/${ID}/invoices/i-1`);
    expect(TestBed.inject(Router).lastSuccessfulNavigation()?.extras.state).toEqual({
      returnTarget: { label: 'Job', url: `/jobs/${ID}` },
    });
    expect(headerTitle(root())).toBe('Invoice');
    expect(headerBack(root(), 'Job')).not.toBeNull();
  });

  it("with both rows, the Estimate's row still opens its screen", async () => {
    await open(job({ estimate: ESTIMATE, invoice: INVOICE }));

    controls('Estimate E-0001')[0].click();
    await settle();

    expect(url()).toBe(`/jobs/${ID}/estimates/e-1`);
  });

  it('a Rejected Invoice shows its row with the Rejected chip, and the Job stays Active', async () => {
    await open(
      job({ estimate: ESTIMATE, invoice: { ...INVOICE, status: InvoiceStatus.Rejected } }),
    );

    const rows = controls('Invoice I-0001');
    expect(rows).toHaveLength(1);
    expect(text(rows[0])).toContain('Rejected');
    expect(text(rows[0])).toContain('$282.43');
    expect(text(root())).toMatch(/Created 11\/18\/2026\W*Active/);
    expect(text(root())).not.toMatch(/Paid \d/);
  });

  it('a Completed Job with a Paid Invoice shows "Paid 11/24/2026" on its card and the Paid chip on the row', async () => {
    await open(
      job({
        status: JobStatus.Completed,
        paidOn: '2026-11-24',
        estimate: ESTIMATE,
        invoice: { ...INVOICE, status: InvoiceStatus.Paid },
      }),
    );

    const whole = text(root());
    expect(whole).toMatch(/Created 11\/18\/2026\W*Completed\W*Paid 11\/24\/2026/);
    const rows = controls('Invoice I-0001');
    expect(rows).toHaveLength(1);
    expect(text(rows[0])).toContain('Paid');
    expect(text(rows[0])).not.toContain('Pending');
  });
});
