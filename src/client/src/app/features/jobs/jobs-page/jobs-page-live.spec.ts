import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { ChangeDetectionStrategy, Component, Provider } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import { JobListItemResponse, JobListResponse, JobStatus } from '../../../api/generated/api-client';
import { LIVE_GATHER_MS } from '../../../shared/realtime/live-refresh';
import { RealtimeService } from '../../../shared/realtime/realtime.service';
import {
  RealtimeStub,
  documentChanged,
  realtimeStub,
} from '../../../shared/realtime/realtime.testing';
import { SKELETON_DELAY_MS } from '../../../shared/ui/screen-state/screen-state';
import { JobService } from '../job.service';
import { jobListItem, jobListVisit, text } from '../jobs.testing';
import { JobsPage } from './jobs-page';

/*
 * The Jobs list with live updates T3 (Design Note live updates T3, decision 1): any `DocumentChanged` re-reads the list
 * quietly (no skeleton; a payment moves a Job to Completed, a new document changes hasEstimate or hasInvoice), keeping
 * `?tab=`, `?q=` and the rows on screen; two events within 300 ms make one read; a (re)connect re-reads once; a failed
 * quiet read leaves the rows. With no live updates service the list works as before.
 */

@Component({
  selector: 'app-job-stub',
  template: 'Job',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class JobStub {}

const TODAY = '2026-11-30';

const FAUCET = jobListItem('Fix the faucet', {
  id: 'j-faucet',
  customerName: 'Maple Street Dental',
  nextVisit: jobListVisit('2026-11-30', 'Remove the old faucet'),
  hasInvoice: true,
});

const ITEMS: JobListItemResponse[] = [
  FAUCET,
  jobListItem('Clean the gutters', {
    id: 'j-gutters',
    customerName: 'Riverside Bakery',
    nextVisit: jobListVisit('2026-12-01', 'Clean out the downspouts'),
  }),
  jobListItem('Replace the disposal', {
    id: 'j-disposal',
    status: JobStatus.Completed,
    customerName: 'Harbor View Cafe',
    paidOn: '2026-11-28',
  }),
];

/** The Customer paid the faucet's Invoice: its Job is Completed. */
const AFTER_PAYMENT: JobListItemResponse[] = [
  { ...FAUCET, status: JobStatus.Completed, paidOn: '2026-11-30', nextVisit: undefined },
  ...ITEMS.slice(1),
];

function answer(items: JobListItemResponse[] = ITEMS): Observable<JobListResponse> {
  return of({ today: TODAY, items });
}

describe('JobsPage live updates (T3)', () => {
  let harness: RouterTestingHarness;
  let list: ReturnType<typeof vi.fn<() => Observable<JobListResponse>>>;
  let realtime: RealtimeStub;

  beforeEach(() => {
    realtime = realtimeStub(true);
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2031-05-17T12:00:00Z'));
  });

  afterEach(() => vi.useRealTimers());

  /** Opens `url`; each read answers with the next of `answers` (the last one repeats). */
  async function open(
    url: string,
    answers: Observable<JobListResponse>[] = [answer()],
    live: Provider[] = [{ provide: RealtimeService, useValue: realtime }],
  ): Promise<void> {
    let call = 0;
    list = vi.fn(() => answers[Math.min(call++, answers.length - 1)]);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'jobs', component: JobsPage },
          { path: 'jobs/:id', component: JobStub },
        ]),
        provideLocationMocks(),
        { provide: JobService, useValue: { list } },
        ...live,
      ],
    });
    harness = await RouterTestingHarness.create();
    TestBed.inject(Router).initialNavigation();
    await harness.navigateByUrl(url);
    await wait(0);
  }

  async function wait(ms: number): Promise<void> {
    await vi.advanceTimersByTimeAsync(ms);
    harness.detectChanges();
    await vi.advanceTimersByTimeAsync(0);
    harness.detectChanges();
  }

  async function changed(more: Parameters<typeof documentChanged>[0] = {}): Promise<void> {
    realtime.documentChanges$.next(documentChanged(more));
    await wait(0);
  }

  function root(): HTMLElement {
    return harness.routeNativeElement!;
  }

  function descriptions(): string[] {
    return [...root().querySelectorAll('app-job-row .description')].map((e) => text(e));
  }

  function rowOf(description: string): Element | undefined {
    return [...root().querySelectorAll('app-job-row')].find((row) =>
      text(row).includes(description),
    );
  }

  function field(): HTMLInputElement {
    return root().querySelector<HTMLInputElement>('#job-search')!;
  }

  function quiet(): void {
    expect(root().querySelector('.skeleton-card'), 'no skeleton').toBeNull();
    expect(root().querySelector('app-screen-state[aria-busy="true"]'), 'not busy').toBeNull();
    expect(root().querySelector('[role="alert"]'), 'no error').toBeNull();
  }

  it('re-reads the list quietly on an invoice payment: the Job moves to Completed, ?tab= and ?q= kept', async () => {
    const pending = new Subject<JobListResponse>();
    await open('/jobs?tab=completed&q=a', [answer(), pending]);
    expect(descriptions()).toEqual(['Replace the disposal']);
    const row = rowOf('Replace the disposal');

    await changed({ kind: 'invoice', jobId: 'j-faucet', change: 'Paid', version: 2 });
    expect(list, 'it gathers first').toHaveBeenCalledTimes(1);
    await wait(LIVE_GATHER_MS);
    expect(list).toHaveBeenCalledTimes(2);

    await wait(SKELETON_DELAY_MS);
    quiet();
    expect(descriptions(), 'the rows stay while it reads').toEqual(['Replace the disposal']);

    pending.next({ today: TODAY, items: AFTER_PAYMENT });
    pending.complete();
    await wait(0);

    quiet();
    expect(descriptions()).toEqual(['Fix the faucet', 'Replace the disposal']);
    expect(rowOf('Replace the disposal'), 'the same row, so the scroll stays').toBe(row);
    expect(TestBed.inject(Location).path()).toBe('/jobs?tab=completed&q=a');
    expect(field().value).toBe('a');
  });

  it('re-reads on an estimate event too, with the Active tab kept', async () => {
    await open('/jobs', [
      answer(),
      answer([...ITEMS, jobListItem('Paint the fence', { id: 'j-fence' })]),
    ]);

    await changed({ kind: 'estimate', jobId: 'j-fence', change: 'Created', version: 1 });
    await wait(LIVE_GATHER_MS);

    quiet();
    expect(list).toHaveBeenCalledTimes(2);
    expect(descriptions()).toContain('Paint the fence');
    expect(TestBed.inject(Location).path()).toBe('/jobs');
  });

  it('two events within 300 ms make one read', async () => {
    await open('/jobs');

    await changed({ kind: 'estimate', change: 'Canceled', version: 3 });
    await wait(100);
    await changed({ kind: 'invoice', change: 'Canceled', version: 2 });
    await wait(LIVE_GATHER_MS);
    await wait(LIVE_GATHER_MS);

    expect(list).toHaveBeenCalledTimes(2);
  });

  it('a failed quiet read leaves the rows, with no error', async () => {
    await open('/jobs', [answer(), throwError(() => new Error('offline'))]);

    await changed({ kind: 'invoice', change: 'Paid', version: 2 });
    await wait(LIVE_GATHER_MS);

    expect(list).toHaveBeenCalledTimes(2);
    quiet();
    expect(descriptions()).toEqual(['Fix the faucet', 'Clean the gutters']);
  });

  it('re-reads quietly once after a (re)connect', async () => {
    await open('/jobs', [answer(), answer(AFTER_PAYMENT)]);

    realtime.catchUp$.next();
    await wait(LIVE_GATHER_MS);
    await wait(LIVE_GATHER_MS);

    quiet();
    expect(list).toHaveBeenCalledTimes(2);
    expect(descriptions()).toEqual(['Clean the gutters']);
  });

  it('an event during the first load waits for it: the quiet read starts only once the first one answered', async () => {
    const first = new Subject<JobListResponse>();
    await open('/jobs', [first, answer(AFTER_PAYMENT)]);

    await changed({ kind: 'invoice', jobId: 'j-faucet', change: 'Paid', version: 2 });
    await wait(LIVE_GATHER_MS * 3);
    expect(list, 'held while the first read is on its way').toHaveBeenCalledOnce();

    first.next({ today: TODAY, items: ITEMS });
    first.complete();
    await wait(0);
    await wait(0);

    expect(list).toHaveBeenCalledTimes(2);
    quiet();
    expect(descriptions()).toEqual(['Clean the gutters']);
  });

  it('a quiet read that answers after Try again answered leaves the newer rows of Try again', async () => {
    const quietRead = new Subject<JobListResponse>();
    await open('/jobs', [throwError(() => new Error('offline')), quietRead, answer(AFTER_PAYMENT)]);

    await changed({ kind: 'invoice', jobId: 'j-faucet', change: 'Paid', version: 2 });
    await wait(LIVE_GATHER_MS);
    expect(list, 'the quiet read is on its way').toHaveBeenCalledTimes(2);

    const tryAgain = [...root().querySelectorAll<HTMLElement>('button')].find(
      (button) => text(button) === 'Try again',
    );
    expect(tryAgain, 'Try again').toBeTruthy();
    tryAgain!.click();
    await wait(0);
    expect(list).toHaveBeenCalledTimes(3);
    expect(descriptions()).toEqual(['Clean the gutters']);

    quietRead.next({ today: TODAY, items: ITEMS });
    quietRead.complete();
    await wait(0);

    expect(descriptions(), "Try again's answer stays").toEqual(['Clean the gutters']);
  });

  it('with no live updates service, the list reads once as before', async () => {
    await open('/jobs', [answer()], []);

    await wait(LIVE_GATHER_MS * 10);

    expect(list).toHaveBeenCalledOnce();
    expect(descriptions()).toEqual(['Fix the faucet', 'Clean the gutters']);
  });
});
