import { provideLocationMocks } from '@angular/common/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import { EstimateResponse, SwaggerException } from '../../../api/generated/api-client';
import { ClipboardService } from '../../../shared/clipboard/clipboard.service';
import { LIVE_GATHER_MS } from '../../../shared/realtime/live-refresh';
import { RealtimeService } from '../../../shared/realtime/realtime.service';
import {
  RealtimeStub,
  documentChanged,
  realtimeStub,
} from '../../../shared/realtime/realtime.testing';
import { EstimateService } from '../estimate.service';
import { ESTIMATES_ROUTES } from '../estimates.routes';
import {
  EstimatesHost,
  JOB_ID,
  OtherScreen,
  controlsNamed,
  headerBack,
  savedEstimate,
  text,
} from '../estimates.testing';

/*
 * The live Estimate screen (Story 6.7, live updates T3; Design Note section 2 "Client", items 2 to 4 and 9, decisions
 * 9 and 10) at `/jobs/job-1/estimates/e-1`, with the real screen header. The server is stubbed at `EstimateService`
 * (`get`, `generateLink`), the shell's live updates at `RealtimeService` (a stand-in the spec drives). Found by role,
 * accessible name and visible text only.
 *
 * Red by design until the client build (live updates T3, step 4).
 */

const ESTIMATE_URL = `/jobs/${JOB_ID}/estimates/e-1`;
const UPDATED = 'This estimate was just updated.';
const GONE = 'This estimate no longer exists.';
const LOAD_ERROR = "Couldn't load. Check your signal and try again.";
const LINK = 'https://app.example.com/e/q7Lm2Xv9TzR4kWb8Nc1PdA';
const TAB = { label: 'Jobs', icon: 'jobs', order: 2 };

/** The Estimate e-1 at `version`, as `GET` answers it. */
function estimate(version: number, more: Partial<EstimateResponse> = {}): EstimateResponse {
  return { ...savedEstimate('e-1'), version, ...more };
}

/** Another Estimate of the same Job at `version`, opened in the same screen (the component is reused). */
function otherEstimate(id: string, version: number): EstimateResponse {
  return { ...savedEstimate(id), version };
}

function offline(): unknown {
  return new SwaggerException('x', 0, '', {}, null);
}

function notFound(): unknown {
  return new SwaggerException('x', 404, '', {}, null);
}

describe('EstimatePage, live', () => {
  let harness: RouterTestingHarness;
  let get: ReturnType<typeof vi.fn<(id: string) => Observable<EstimateResponse>>>;
  let generateLink: ReturnType<typeof vi.fn<(id: string) => Observable<EstimateResponse>>>;
  let realtime: RealtimeStub;

  beforeEach(() => {
    vi.useFakeTimers();
    realtime = realtimeStub(true);
    get = vi.fn((id: string) => of(id === 'e-1' ? estimate(2) : otherEstimate(id, 2)));
    generateLink = vi.fn(() => of(estimate(2, { link: LINK })));
  });

  afterEach(() => vi.useRealTimers());

  async function open(withRealtime = true): Promise<void> {
    TestBed.configureTestingModule({
      providers: [
        provideLocationMocks(),
        provideRouter([
          {
            path: '',
            component: EstimatesHost,
            children: [
              { path: 'jobs/:jobId/estimates', data: { tab: TAB }, children: ESTIMATES_ROUTES },
              { path: 'jobs/:id', title: 'Job', component: OtherScreen },
            ],
          },
        ]),
        { provide: EstimateService, useValue: { get, generateLink } },
        { provide: ClipboardService, useValue: { copy: vi.fn(() => Promise.resolve(true)) } },
        ...(withRealtime ? [{ provide: RealtimeService, useValue: realtime }] : []),
      ],
    });
    TestBed.inject(Router).setUpLocationChangeListener();
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(ESTIMATE_URL);
    await wait(0);
  }

  /** Lets `ms` pass, then the screen render what came. */
  async function wait(ms: number): Promise<void> {
    await vi.advanceTimersByTimeAsync(ms);
    harness.detectChanges();
    await vi.advanceTimersByTimeAsync(0);
    harness.detectChanges();
  }

  /** The gathering time and a little more: the screen has acted on what it gathered. */
  function gathered(): Promise<void> {
    return wait(LIVE_GATHER_MS + 50);
  }

  function root(): HTMLElement {
    return harness.routeNativeElement!;
  }

  /** The screen's own words, without the header. */
  function screen(): string {
    const page = root().querySelector('app-estimate-page');
    return page ? text(page) : '';
  }

  /** The info banner "This estimate was just updated.", or `null`. */
  function updatedBanner(): HTMLElement | null {
    return (
      [...root().querySelectorAll<HTMLElement>('app-estimate-page app-banner')].find((banner) =>
        text(banner).includes(UPDATED),
      ) ?? null
    );
  }

  /** **Refresh** of the banner, or `null` while there is no banner. */
  function refreshButton(): HTMLElement | null {
    const banner = updatedBanner();
    return banner ? button('Refresh', banner) : null;
  }

  function button(name: string, scope: ParentNode = root()): HTMLElement | null {
    return controlsNamed(scope, name)[0] ?? null;
  }

  async function tap(control: HTMLElement | null, name: string): Promise<void> {
    expect(control, name).toBeTruthy();
    control!.click();
    await wait(0);
  }

  function send(more: Parameters<typeof documentChanged>[0]): void {
    realtime.documentChanges$.next(
      documentChanged({ kind: 'estimate', documentId: 'e-1', jobId: JOB_ID, ...more }),
    );
  }

  /** An Invoice event of a Job, as the hub sends it after the Job's Invoice is made or deleted elsewhere. */
  function sendInvoice(more: Parameters<typeof documentChanged>[0]): void {
    realtime.documentChanges$.next(
      documentChanged({ kind: 'invoice', documentId: 'i-1', jobId: JOB_ID, ...more }),
    );
  }

  describe('another device edits the Estimate', () => {
    it('shows the info banner with Refresh once the gathering time has passed, and reads nothing', async () => {
      await open();

      send({ change: 'Edited', version: 3 });
      await wait(LIVE_GATHER_MS - 50);
      expect(updatedBanner(), 'not before the gathering time').toBeNull();
      await wait(100);

      const banner = updatedBanner();
      expect(banner, 'the banner').not.toBeNull();
      expect(banner!.classList).toContain('banner-info');
      expect(text(banner!)).toBe(`${UPDATED} Refresh`);
      expect(button('Refresh', banner!), 'Refresh').not.toBeNull();
      expect(get).toHaveBeenCalledOnce();
    });

    it('Refresh reads the Estimate once, shows it and the banner goes', async () => {
      await open();
      send({ change: 'Edited', version: 3 });
      await gathered();
      get.mockReturnValue(of(estimate(3, { total: 300 })));

      await tap(refreshButton(), 'Refresh');
      await wait(0);

      expect(get).toHaveBeenCalledTimes(2);
      expect(updatedBanner()).toBeNull();
      expect(screen()).toMatch(/Total\s*\$300\.00/);
    });

    it('two events within the gathering time show one banner', async () => {
      await open();

      send({ change: 'Edited', version: 3 });
      await wait(100);
      send({ change: 'Edited', version: 4 });
      await gathered();

      expect(root().querySelectorAll('app-estimate-page app-banner')).toHaveLength(1);
      expect(updatedBanner()).not.toBeNull();
    });

    it("a failed Refresh shows the screen's load error with Try again", async () => {
      await open();
      send({ change: 'Edited', version: 3 });
      await gathered();
      get.mockReturnValue(throwError(offline));

      await tap(refreshButton(), 'Refresh');
      await wait(0);

      expect(get).toHaveBeenCalledTimes(2);
      expect(screen()).toContain(LOAD_ERROR);
      expect(button('Try again')).not.toBeNull();
    });

    it('a Refresh that answers 404 shows "This estimate no longer exists."', async () => {
      await open();
      send({ change: 'Edited', version: 3 });
      await gathered();
      get.mockReturnValue(throwError(notFound));

      await tap(refreshButton(), 'Refresh');
      await wait(0);

      expect(screen()).toContain(GONE);
      expect(screen()).not.toContain(LOAD_ERROR);
    });
  });

  describe('an event the screen already shows', () => {
    it.each([2, 1])(
      'an Edited event at version %i (the shown one is 2) shows nothing',
      async (version) => {
        await open();

        send({ change: 'Edited', version });
        await gathered();

        expect(updatedBanner()).toBeNull();
        expect(get).toHaveBeenCalledOnce();
      },
    );

    it('an event for another Estimate shows nothing', async () => {
      await open();

      send({ documentId: 'e-2', change: 'Edited', version: 9 });
      await gathered();

      expect(updatedBanner()).toBeNull();
    });
  });

  describe('LinkGenerated (the version stays the same)', () => {
    it('shows the banner when the screen shows no link', async () => {
      await open();

      send({ change: 'LinkGenerated', version: 2 });
      await gathered();

      expect(updatedBanner()).not.toBeNull();
    });

    it('shows nothing when the screen already shows a working link', async () => {
      get.mockReturnValue(of(estimate(2, { link: LINK, linkExpiresAt: '2031-01-01T00:00:00Z' })));
      await open();

      send({ change: 'LinkGenerated', version: 2 });
      await gathered();

      expect(updatedBanner()).toBeNull();
    });
  });

  describe("the screen's own Generate link", () => {
    it('holds the events while it is on its way: its own LinkGenerated shows nothing, an edit made meanwhile shows the banner after the answer', async () => {
      await open();
      const answer = new Subject<EstimateResponse>();
      generateLink.mockReturnValue(answer);
      button('Generate link')!.click();
      await wait(0);

      send({ change: 'LinkGenerated', version: 2 });
      send({ change: 'Edited', version: 3 });
      await gathered();
      expect(updatedBanner(), 'held while Generate link is on its way').toBeNull();

      answer.next(estimate(2, { link: LINK, linkExpiresAt: '2031-01-01T00:00:00Z' }));
      answer.complete();
      await gathered();

      expect(updatedBanner(), 'the edit made meanwhile').not.toBeNull();
      expect(get).toHaveBeenCalledOnce();
    });

    it('its own LinkGenerated alone shows nothing once the answer shows the link', async () => {
      await open();
      const answer = new Subject<EstimateResponse>();
      generateLink.mockReturnValue(answer);
      button('Generate link')!.click();
      await wait(0);

      send({ change: 'LinkGenerated', version: 2 });
      await gathered();
      answer.next(estimate(2, { link: LINK, linkExpiresAt: '2031-01-01T00:00:00Z' }));
      answer.complete();
      await gathered();

      expect(updatedBanner()).toBeNull();
      expect(button('Copy link')).not.toBeNull();
    });
  });

  describe('Deleted', () => {
    it('shows "This estimate no longer exists." in place of the content, and the header keeps its back', async () => {
      await open();

      send({ change: 'Deleted', version: null });
      await gathered();

      const message = root().querySelector('app-estimate-page [role="alert"]');
      expect(message && text(message)).toBe(GONE);
      expect(root().querySelector('app-document-sheet')).toBeNull();
      expect(button('Generate link')).toBeNull();
      expect(updatedBanner()).toBeNull();
      expect(headerBack(root(), 'Job')).not.toBeNull();
      expect(get).toHaveBeenCalledOnce();
    });
  });

  describe('a read that answers 404', () => {
    it('on opening shows "This estimate no longer exists.", not the load error', async () => {
      get.mockReturnValue(throwError(notFound));

      await open();

      expect(screen()).toContain(GONE);
      expect(screen()).not.toContain(LOAD_ERROR);
      expect(button('Try again')).toBeNull();
      expect(headerBack(root(), 'Job')).not.toBeNull();
    });
  });

  describe('after a (re)connect', () => {
    it('reads the Estimate once and shows the banner when its version is higher, keeping the shown one', async () => {
      await open();
      get.mockReturnValue(of(estimate(3, { total: 300 })));

      realtime.catchUp$.next();
      await gathered();

      expect(get).toHaveBeenCalledTimes(2);
      expect(updatedBanner()).not.toBeNull();
      expect(screen()).toMatch(/Total\s*\$282\.43/);
    });

    it('reads once and shows nothing when the version is the same', async () => {
      await open();

      realtime.catchUp$.next();
      await gathered();

      expect(get).toHaveBeenCalledTimes(2);
      expect(updatedBanner()).toBeNull();
    });

    it('shows the banner when the read has the same version with a link the screen does not show', async () => {
      await open();
      get.mockReturnValue(of(estimate(2, { link: LINK, linkExpiresAt: '2031-01-01T00:00:00Z' })));

      realtime.catchUp$.next();
      await gathered();

      expect(get).toHaveBeenCalledTimes(2);
      expect(updatedBanner()).not.toBeNull();
      expect(button('Generate link'), 'the shown Estimate stays').not.toBeNull();
    });

    it('shows the banner when the read has the same version and an Invoice made while it was away', async () => {
      await open();
      get.mockReturnValue(of(estimate(2, { hasInvoice: true })));

      realtime.catchUp$.next();
      await gathered();

      expect(get).toHaveBeenCalledTimes(2);
      expect(updatedBanner()).not.toBeNull();
    });

    it('a read that answers 404 shows "This estimate no longer exists."', async () => {
      await open();
      get.mockReturnValue(throwError(notFound));

      realtime.catchUp$.next();
      await gathered();

      expect(screen()).toContain(GONE);
    });

    it('a read that answers 404 once the screen shows its own answer instead changes nothing', async () => {
      await open();
      const read = new Subject<EstimateResponse>();
      get.mockReturnValue(read);
      realtime.catchUp$.next();
      await gathered();
      expect(get).toHaveBeenCalledTimes(2);

      await tap(button('Generate link'), 'Generate link');
      expect(button('Copy link'), 'the own answer shows').not.toBeNull();
      read.error(notFound());
      await wait(0);

      expect(screen()).not.toContain(GONE);
      expect(button('Copy link')).not.toBeNull();
    });
  });

  describe("the Job's Invoice is made or deleted elsewhere (the lock of an invoiced Estimate)", () => {
    it('an Invoice Created for its Job shows the banner while the Estimate shows no Invoice', async () => {
      await open();

      sendInvoice({ change: 'Created', version: 0 });
      await gathered();

      expect(updatedBanner()).not.toBeNull();
      expect(screen()).not.toContain(GONE);
      expect(get).toHaveBeenCalledOnce();
    });

    it('an Invoice Deleted while the Estimate shows its Invoice shows the banner, never the not-found state', async () => {
      get.mockReturnValue(of(estimate(2, { hasInvoice: true })));
      await open();

      sendInvoice({ change: 'Deleted', version: null });
      await gathered();

      expect(updatedBanner()).not.toBeNull();
      expect(screen()).not.toContain(GONE);
      expect(root().querySelector('app-document-sheet')).not.toBeNull();
    });

    it('Refresh reads the Estimate once and shows the lock', async () => {
      await open();
      sendInvoice({ change: 'Created', version: 0 });
      await gathered();
      get.mockReturnValue(of(estimate(2, { hasInvoice: true })));

      await tap(refreshButton(), 'Refresh');
      await wait(0);

      expect(get).toHaveBeenCalledTimes(2);
      expect(updatedBanner()).toBeNull();
      expect(screen()).toContain('To change this estimate, delete the invoice first.');
    });

    it('an Invoice event of another Job shows nothing', async () => {
      await open();

      sendInvoice({ jobId: 'job-2', change: 'Created', version: 0 });
      sendInvoice({ jobId: 'job-2', change: 'Deleted', version: null });
      await gathered();

      expect(updatedBanner()).toBeNull();
      expect(screen()).not.toContain(GONE);
    });

    it.each([
      { hasInvoice: true, change: 'Created' as const, version: 0 },
      { hasInvoice: false, change: 'Deleted' as const, version: null },
      { hasInvoice: false, change: 'Edited' as const, version: 5 },
      { hasInvoice: true, change: 'Paid' as const, version: 5 },
    ])(
      'an Invoice $change while the Estimate shows hasInvoice $hasInvoice shows nothing',
      async ({ hasInvoice, change, version }) => {
        get.mockReturnValue(of(estimate(2, { hasInvoice })));
        await open();

        sendInvoice({ change, version });
        await gathered();

        expect(updatedBanner()).toBeNull();
        expect(screen()).not.toContain(GONE);
      },
    );
  });

  describe('another Estimate opened in the same screen within the gathering time', () => {
    it.each([
      { change: 'Edited' as const, version: 9 },
      { change: 'Deleted' as const, version: null },
    ])(
      'a $change of the Estimate shown before shows nothing on the new one',
      async ({ change, version }) => {
        await open();

        send({ change, version });
        await harness.navigateByUrl(`/jobs/${JOB_ID}/estimates/e-2`);
        await gathered();

        expect(get).toHaveBeenLastCalledWith('e-2');
        expect(screen()).toMatch(/Total/);
        expect(updatedBanner()).toBeNull();
        expect(screen()).not.toContain(GONE);
      },
    );
  });

  describe('with no connection', () => {
    it('without the live updates the screen opens and works as before', async () => {
      await open(false);

      expect(screen()).toContain('Pending');
      expect(screen()).toMatch(/Total\s*\$282\.43/);

      await tap(button('Generate link'), 'Generate link');
      await wait(0);

      expect(generateLink).toHaveBeenCalledOnce();
      expect(button('Copy link')).not.toBeNull();
    });
  });
});
