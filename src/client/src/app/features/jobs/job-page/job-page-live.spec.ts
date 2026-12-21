import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import {
  ApiProblemDetailsCode,
  EstimateStatus,
  EstimateSummaryResponse,
  InvoiceStatus,
  InvoiceSummaryResponse,
  JobResponse,
  JobStatus,
  SwaggerException,
} from '../../../api/generated/api-client';
import { LIVE_GATHER_MS } from '../../../shared/realtime/live-refresh';
import { RealtimeService } from '../../../shared/realtime/realtime.service';
import {
  RealtimeStub,
  documentChanged,
  realtimeStub,
} from '../../../shared/realtime/realtime.testing';
import { JobService } from '../job.service';
import { accessibleName, findDialogIn, text } from '../jobs.testing';
import {
  JOB_ID,
  JobScreen,
  expense,
  jobWith,
  problem,
  provideJobScreen,
} from './job-page-expenses.testing';

/*
 * The live Job screen (Story 6.7, live updates T3, Design Note decision 6): a `DocumentChanged` of one of this Job's
 * documents, or a (re)connect, reads the Job again quietly (no "Loading the latest…", no skeleton) and shows it in
 * place: the status, the Estimate and Invoice parts, Add estimate / Add invoice and Profit follow. The events are gathered
 * for 300 ms and read once; the screen's own request, an open menu, confirm or sheet holds them (nothing open is
 * closed), and an event whose document the Job already shows at that version or above is skipped. A `404` is "This job
 * no longer exists."; any other failed read leaves the screen as it is. With no connection the screen is as before.
 * The gathering time runs on real timers, as the screen's helpers settle on them.
 */

const JOB_URL = `/jobs/${JOB_ID}`;
const DESCRIPTION = 'Spring cleanup, mulch beds and weekly mowing';
const NOT_FOUND = 'This job no longer exists.';
const READING = 'Loading the latest…';
const CANCELED_PROFIT = "Profit isn't counted for a canceled job.";

const ESTIMATE: EstimateSummaryResponse = {
  id: 'e-1',
  number: 'E-0001',
  status: EstimateStatus.Approved,
  createdOn: '2026-11-19',
  total: 187.43,
  version: 1,
};

const INVOICE: InvoiceSummaryResponse = {
  id: 'i-1',
  number: 'I-0001',
  status: InvoiceStatus.Pending,
  createdOn: '2026-11-21',
  subtotal: 180,
  total: 187.43,
  version: 0,
};

/** The Job as this device shows it: Active, version 3, with an Approved Estimate (v1) and a Pending Invoice (v0). */
function shownJob(overrides: Partial<JobResponse> = {}): JobResponse {
  return jobWith([], { estimate: ESTIMATE, invoice: INVOICE, version: 3, ...overrides });
}

/** The same Job after a Cancel job on another device: its Estimate is at v2 and its Invoice at v1, both Canceled. */
function canceledJob(): JobResponse {
  return shownJob({
    status: JobStatus.Canceled,
    canceledOn: '2026-11-25',
    canBeDeleted: false,
    estimate: { ...ESTIMATE, status: EstimateStatus.Canceled, version: 2 },
    invoice: { ...INVOICE, status: InvoiceStatus.Canceled, version: 1 },
    version: 4,
  });
}

/** The two events of that Cancel job. */
function cancelEvents(): ReturnType<typeof documentChanged>[] {
  return [
    documentChanged({ documentId: ESTIMATE.id, jobId: JOB_ID, change: 'Canceled', version: 2 }),
    documentChanged({
      kind: 'invoice',
      documentId: INVOICE.id,
      jobId: JOB_ID,
      change: 'Canceled',
      version: 1,
    }),
  ];
}

function offline(): unknown {
  return new SwaggerException('x', 0, '', {}, null);
}

/** Waits a little longer than the gathering time, on real timers, and lets the answers in. */
async function gathered(screen: JobScreen): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, LIVE_GATHER_MS + 30));
  await screen.settle();
}

describe('JobPage: live updates', () => {
  let screen: JobScreen;
  let realtime: RealtimeStub;
  const get = vi.fn<JobService['get']>();
  const cancel = vi.fn<JobService['cancel']>();
  const moveToActive = vi.fn<JobService['moveToActive']>();
  const addExpense = vi.fn<JobService['addExpense']>();

  async function open(connected = true): Promise<void> {
    realtime = realtimeStub();
    TestBed.configureTestingModule({
      providers: [
        ...provideJobScreen({ get, cancel, moveToActive, addExpense }),
        ...(connected ? [{ provide: RealtimeService, useValue: realtime }] : []),
      ],
    });
    screen = await JobScreen.create();
    await screen.go(JOB_URL);
  }

  function send(...events: ReturnType<typeof documentChanged>[]): void {
    events.forEach((event) => realtime.documentChanges$.next(event));
  }

  function menu(): HTMLElement | null {
    return findDialogIn(document, DESCRIPTION);
  }

  /** The Edit job sheet, or `null` when it is closed. */
  function editSheet(): HTMLElement | null {
    return findDialogIn(document, 'Edit job');
  }

  /** "Delete this job?", or `null` when it is closed. */
  function deleteConfirm(): HTMLElement | null {
    return (
      [...document.querySelectorAll<HTMLElement>('[role="alertdialog"]')].find(
        (candidate) => accessibleName(candidate) === 'Delete this job?',
      ) ?? null
    );
  }

  beforeEach(() => {
    for (const call of [get, cancel, moveToActive, addExpense]) {
      call.mockReset();
    }
  });

  it('Cancel job on another device: its two events within 300 ms read the Job once, quietly, and the screen follows', async () => {
    const answer = new Subject<JobResponse>();
    get.mockReturnValueOnce(of(shownJob())).mockReturnValueOnce(answer);
    await open();

    send(...cancelEvents());
    await screen.settle();
    expect(get).toHaveBeenCalledTimes(1);

    await gathered(screen);
    expect(get).toHaveBeenCalledTimes(2);
    expect(get).toHaveBeenLastCalledWith(JOB_ID);
    // Quiet: the Job stays as it is, with no "Loading the latest…", no dimming and no skeleton.
    expect(text(screen.root)).not.toContain(READING);
    expect(screen.root.querySelector('.stale, [aria-busy="true"], .skeleton')).toBeNull();
    expect(text(screen.part('Profit'))).not.toContain(CANCELED_PROFIT);

    answer.next(canceledJob());
    answer.complete();
    await screen.settle();

    expect(text(screen.part('Profit'))).toContain(CANCELED_PROFIT);
    expect(text(screen.root)).toContain('Canceled');
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('a 404 of that read says "This job no longer exists."', async () => {
    get
      .mockReturnValueOnce(of(shownJob()))
      .mockReturnValueOnce(
        throwError(() => problem(404, ApiProblemDetailsCode.Resource_not_found)),
      );
    await open();

    send(...cancelEvents());
    await gathered(screen);

    expect(get).toHaveBeenCalledTimes(2);
    expect(text(screen.root)).toContain(NOT_FOUND);
    expect(screen.control('More actions', document)).toBeNull();
  });

  it('a read that fails otherwise leaves the screen as it is, with no error', async () => {
    get.mockReturnValueOnce(of(shownJob())).mockReturnValueOnce(throwError(() => offline()));
    await open();

    send(...cancelEvents());
    await gathered(screen);

    expect(get).toHaveBeenCalledTimes(2);
    expect(text(screen.root)).toContain(DESCRIPTION);
    expect(text(screen.root)).not.toContain(NOT_FOUND);
    expect(text(screen.root)).not.toContain("Couldn't load.");
    expect(screen.root.querySelector('[role="alert"]')).toBeNull();
    expect(screen.control('More actions', document)).not.toBeNull();
  });

  it("an own action's answer that shows while the quiet read is on its way stays when the older Job answers", async () => {
    const answer = new Subject<JobResponse>();
    get.mockReturnValueOnce(of(shownJob())).mockReturnValueOnce(answer);
    addExpense.mockReturnValue(of(expense(1, 25)));
    await open();

    send(...cancelEvents());
    await gathered(screen);
    expect(get).toHaveBeenCalledTimes(2);

    await screen.addExpense('Expense 1', '25');
    expect(addExpense).toHaveBeenCalledOnce();
    expect(screen.sheet()).toBeNull();
    expect(screen.shownExpenses()).toEqual(['Expense 1']);

    // The read began before the expense was added: its Job has no expense.
    answer.next(canceledJob());
    answer.complete();
    await screen.settle();

    expect(screen.shownExpenses(), 'the own answer stays').toEqual(['Expense 1']);
    expect(text(screen.part('Profit'))).not.toContain(CANCELED_PROFIT);
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('a new document the Job does not show yet reads the Job: Add invoice goes and the Invoice shows', async () => {
    const approved = shownJob({ invoice: undefined });
    get.mockReturnValueOnce(of(approved)).mockReturnValueOnce(of(shownJob({ version: 4 })));
    await open();
    expect(screen.control('Add invoice')).not.toBeNull();

    send(
      documentChanged({
        kind: 'invoice',
        documentId: INVOICE.id,
        jobId: JOB_ID,
        change: 'Created',
        version: 0,
      }),
    );
    await gathered(screen);

    expect(get).toHaveBeenCalledTimes(2);
    expect(screen.control('Add invoice')).toBeNull();
    expect(text(screen.root)).toContain('I-0001');
  });

  it('with the expense sheet open the read waits until the sheet closes; the sheet is never closed', async () => {
    get.mockReturnValueOnce(of(shownJob())).mockReturnValueOnce(of(canceledJob()));
    await open();
    await screen.tap('Add expense');
    expect(screen.sheet()).not.toBeNull();

    send(...cancelEvents());
    await gathered(screen);

    expect(get).toHaveBeenCalledTimes(1);
    expect(screen.sheet()).not.toBeNull();

    await screen.tap('Cancel', screen.sheet()!);
    expect(screen.sheet()).toBeNull();
    await screen.settle();

    expect(get).toHaveBeenCalledTimes(2);
    expect(text(screen.part('Profit'))).toContain(CANCELED_PROFIT);
  });

  it('with the Job menu open the read waits until it closes; the menu stays open', async () => {
    get.mockReturnValueOnce(of(shownJob())).mockReturnValueOnce(of(canceledJob()));
    await open();
    await screen.tap('More actions', document);
    expect(menu()).not.toBeNull();

    send(...cancelEvents());
    await gathered(screen);

    expect(get).toHaveBeenCalledTimes(1);
    expect(menu()).not.toBeNull();

    await screen.tap('Back to job', menu()!);
    await screen.settle();

    expect(get).toHaveBeenCalledTimes(2);
  });

  it('with Edit job open the read waits until the sheet closes; the sheet stays open', async () => {
    get.mockReturnValueOnce(of(shownJob())).mockReturnValueOnce(of(canceledJob()));
    await open();
    await screen.tap('More actions', document);
    await screen.tap('Edit', menu()!);
    // The Edit job form is in `@defer (on immediate)`: under a full run its chunk may take longer than `settle()`.
    await vi.waitFor(() => expect(editSheet()).not.toBeNull());

    send(...cancelEvents());
    await gathered(screen);

    expect(get).toHaveBeenCalledTimes(1);
    expect(editSheet()).not.toBeNull();

    await screen.tap('Close', editSheet()!);
    expect(editSheet()).toBeNull();
    await screen.settle();

    expect(get).toHaveBeenCalledTimes(2);
    expect(text(screen.part('Profit'))).toContain(CANCELED_PROFIT);
  });

  it('with "Delete this job?" open the read waits until it closes; the confirm stays open', async () => {
    get.mockReturnValueOnce(of(shownJob())).mockReturnValueOnce(of(canceledJob()));
    await open();
    await screen.tap('More actions', document);
    await screen.tap('Delete job', menu()!);
    expect(deleteConfirm()).not.toBeNull();

    send(...cancelEvents());
    await gathered(screen);

    expect(get).toHaveBeenCalledTimes(1);
    expect(deleteConfirm()).not.toBeNull();

    await screen.tap('Keep job', deleteConfirm()!);
    expect(deleteConfirm()).toBeNull();
    await screen.settle();

    expect(get).toHaveBeenCalledTimes(2);
  });

  it('own Cancel job: its events are held during the request, and once the answer shows their versions nothing more is read', async () => {
    const canceling = new Subject<JobResponse>();
    get.mockReturnValue(of(shownJob()));
    cancel.mockReturnValue(canceling);
    await open();

    await screen.cancelJob();
    expect(cancel).toHaveBeenCalledWith(JOB_ID, 3);
    send(...cancelEvents());
    await gathered(screen);
    expect(get).toHaveBeenCalledTimes(1);

    canceling.next(canceledJob());
    canceling.complete();
    await screen.settle();
    await gathered(screen);

    expect(get).toHaveBeenCalledTimes(1);
    expect(text(screen.part('Profit'))).toContain(CANCELED_PROFIT);
  });

  it('an old event (version at or below the one shown), a delete of a document it does not show and another Job read nothing', async () => {
    get.mockReturnValue(of(shownJob({ invoice: undefined })));
    await open();

    send(
      documentChanged({ documentId: ESTIMATE.id, jobId: JOB_ID, change: 'Edited', version: 1 }),
      documentChanged({ documentId: ESTIMATE.id, jobId: JOB_ID, change: 'Edited', version: 0 }),
      documentChanged({
        documentId: ESTIMATE.id,
        jobId: JOB_ID,
        change: 'LinkGenerated',
        version: 1,
      }),
      documentChanged({
        kind: 'invoice',
        documentId: 'i-gone',
        jobId: JOB_ID,
        change: 'Deleted',
        version: null,
      }),
      documentChanged({ documentId: 'e-9', jobId: 'job-other', change: 'Created', version: 0 }),
    );
    await gathered(screen);

    expect(get).toHaveBeenCalledTimes(1);
  });

  it('a delete of the Estimate it shows reads the Job: Add estimate is back', async () => {
    const draft: EstimateSummaryResponse = { ...ESTIMATE, status: EstimateStatus.Draft };
    get
      .mockReturnValueOnce(of(shownJob({ estimate: draft, invoice: undefined })))
      .mockReturnValueOnce(of(shownJob({ estimate: undefined, invoice: undefined })));
    await open();
    expect(screen.control('Add estimate')).toBeNull();

    send(
      documentChanged({ documentId: ESTIMATE.id, jobId: JOB_ID, change: 'Deleted', version: null }),
    );
    await gathered(screen);

    expect(get).toHaveBeenCalledTimes(2);
    expect(screen.control('Add estimate')).not.toBeNull();
  });

  it('a (re)connect reads the Job once, quietly', async () => {
    const answer = new Subject<JobResponse>();
    get.mockReturnValueOnce(of(shownJob())).mockReturnValueOnce(answer);
    await open();

    realtime.catchUp$.next();
    realtime.catchUp$.next();
    await gathered(screen);

    expect(get).toHaveBeenCalledTimes(2);
    expect(text(screen.root)).not.toContain(READING);
    expect(screen.root.querySelector('.stale, [aria-busy="true"], .skeleton')).toBeNull();

    answer.next(canceledJob());
    answer.complete();
    await screen.settle();

    expect(text(screen.part('Profit'))).toContain(CANCELED_PROFIT);
  });

  it('with no connection the screen works as before', async () => {
    get.mockReturnValue(of(shownJob()));
    await open(false);

    await gathered(screen);

    expect(get).toHaveBeenCalledTimes(1);
    expect(text(screen.root)).toContain(DESCRIPTION);
    expect(screen.control('More actions', document)).not.toBeNull();
  });
});
