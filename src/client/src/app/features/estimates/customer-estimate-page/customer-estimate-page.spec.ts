import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { NEVER, Observable, Subject, TimeoutError, of, throwError } from 'rxjs';
import {
  ApiProblemDetailsCode,
  PublicEstimateResponse,
  PublicEstimateVersionResponse,
  PublicEstimatesClient,
  SwaggerException,
} from '../../../api/generated/api-client';
import { CUSTOMER_ESTIMATE_ROUTES } from '../customer-estimate.routes';
import { CUSTOMER_REQUEST_TIMEOUT_MS } from '../customer-estimate.service';
import {
  JOB_TITLE,
  OtherScreen,
  TAX_LINE,
  TOKEN,
  controlsNamed,
  inOrder,
  isInactive,
  publicEstimate,
  text,
  NO_COMPANY,
  NO_COMPANY_HINT,
  sheetStart,
} from '../estimates.testing';
import { IDLE_STOP_MS, VERSION_CHECK_INTERVAL_MS } from './customer-estimate-page';

/*
 * The Customer's page from the Estimate link (Design Note 4.7-T2, section 4 item 11; layouts `layouts/customer-estimate/`)
 * at `/e/:token`, with the server stubbed at `PublicEstimatesClient` and `setInterval` faked, so the 60-second
 * version check runs on demand. Found by role, accessible name and visible text only.
 *
 * Red by design until the build (4.7-T2).
 */

const EXPIRED = 'This link has expired.';
const CANCELED = 'This estimate was canceled.';
const UPDATED = 'This estimate was just updated.';
const UPDATED_LINE = 'Refresh the page to see the latest version.';

function problem(status: number, code: string): object {
  return { type: 'about:blank', title: 'x', status, code };
}

/** What the generated client throws for a status with no problem body (status 0: no signal). */
function bare(status: number): SwaggerException {
  return new SwaggerException('An unexpected server error occurred.', status, '', {}, null);
}

const NOT_FOUND = problem(404, ApiProblemDetailsCode.Estimate_link_expired);
const GONE = problem(410, ApiProblemDetailsCode.Estimate_canceled);

describe('CustomerEstimatePage', () => {
  let harness: RouterTestingHarness;
  let getPublicEstimate: ReturnType<
    typeof vi.fn<(token: string) => Observable<PublicEstimateResponse>>
  >;
  let getPublicEstimateVersion: ReturnType<
    typeof vi.fn<(token: string) => Observable<PublicEstimateVersionResponse>>
  >;
  let approvePublicEstimate: ReturnType<
    typeof vi.fn<(token: string, body: { version: number }) => Observable<PublicEstimateResponse>>
  >;
  let rejectPublicEstimate: ReturnType<
    typeof vi.fn<
      (
        token: string,
        body: { version: number; comment: string },
      ) => Observable<PublicEstimateResponse>
    >
  >;
  let visibility: DocumentVisibilityState;

  beforeEach(async () => {
    // Only the interval is faked: the version check runs when the test moves the clock.
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    visibility = 'visible';
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => visibility,
    });
    getPublicEstimate = vi.fn(() => of(publicEstimate()));
    getPublicEstimateVersion = vi.fn(() => of({ version: 3 }));
    approvePublicEstimate = vi.fn(() => of(publicEstimate({ approvedOn: '2026-12-02' })));
    rejectPublicEstimate = vi.fn(() => of(publicEstimate({ notApprovedOn: '2026-12-02' })));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'e', children: CUSTOMER_ESTIMATE_ROUTES },
          { path: 'other', component: OtherScreen },
        ]),
        {
          provide: PublicEstimatesClient,
          useValue: {
            getPublicEstimate,
            getPublicEstimateVersion,
            approvePublicEstimate,
            rejectPublicEstimate,
          },
        },
      ],
    });
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => {
    vi.useRealTimers();
    delete (document as { visibilityState?: unknown }).visibilityState;
  });

  function root(): HTMLElement {
    return harness.routeNativeElement!;
  }

  async function settle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      // A macrotask lets the chained reads of a failed answer finish (promises are not tracked by whenStable).
      await new Promise<void>((resolve) => setTimeout(resolve));
      harness.detectChanges();
      await harness.fixture.whenStable();
    }
  }

  async function open(): Promise<void> {
    await harness.navigateByUrl(`/e/${TOKEN}`);
    await settle();
  }

  async function tap(control: HTMLElement | null | undefined, name: string): Promise<void> {
    expect(control, name).toBeTruthy();
    control!.click();
    await settle();
  }

  /** The scrim under `selector`, which must be there. */
  function scrimOf(selector: string): HTMLElement {
    const scrim = root().querySelector<HTMLElement>(selector);
    expect(scrim, selector).not.toBeNull();
    return scrim!;
  }

  /** Moves the faked clock on by `ms` and lets the checks it started answer. */
  async function wait(ms: number): Promise<void> {
    await vi.advanceTimersByTimeAsync(ms);
    await settle();
  }

  async function setVisibility(state: DocumentVisibilityState): Promise<void> {
    visibility = state;
    document.dispatchEvent(new Event('visibilitychange'));
    await settle();
  }

  function robots(): HTMLMetaElement | null {
    return document.head.querySelector<HTMLMetaElement>('meta[name="robots"]');
  }

  function answerButtons(): HTMLElement[] {
    return [...controlsNamed(root(), 'Reject'), ...controlsNamed(root(), 'Approve')];
  }

  describe('the page', () => {
    it('reads the Estimate of the token once and is titled with its number and the business (review fix)', async () => {
      await open();

      expect(getPublicEstimate).toHaveBeenCalledOnce();
      expect(getPublicEstimate).toHaveBeenCalledWith(TOKEN);
      expect(TestBed.inject(Title).getTitle()).toBe('Estimate E-0001 from Green Lawn Care');
    });

    it('is titled with the number alone when the business has no name, and "Estimate" on a card', async () => {
      getPublicEstimate.mockReturnValueOnce(
        of(
          publicEstimate({
            company: { ...publicEstimate().company, businessName: undefined },
          }),
        ),
      );
      await open();
      expect(TestBed.inject(Title).getTitle()).toBe('Estimate E-0001');

      getPublicEstimate.mockReturnValueOnce(throwError(() => NOT_FOUND));
      await harness.navigateByUrl('/other');
      await open();
      expect(TestBed.inject(Title).getTitle()).toBe('Estimate');
    });

    // Added in BUG-065 (Design Note BUG-065): no Document header until the Company profile is saved.
    it('with no business name and no logo starts the sheet with "Estimate E-0001": no header and no hint', async () => {
      getPublicEstimate.mockReturnValueOnce(of(publicEstimate({ company: NO_COMPANY })));
      await open();

      expect(text(sheetStart(root())!)).toBe('Estimate E-0001');
      expect(text(root())).not.toContain(NO_COMPANY_HINT);
    });

    it('shows the company, the number, the Created date, the Job title, the For card, the items and the totals in order', async () => {
      await open();

      const whole = text(root());
      const order = [
        'Green Lawn Care',
        '(555) 014-2290',
        '(555) 014-7731',
        '77 Birch Road, Springfield, IL 62704',
        'Estimate E-0001',
        'Created 12/01/2026',
        JOB_TITLE,
        'For',
        'Maple Grove Townhomes',
        '418 Cedar Lane, Springfield, IL 62704',
        '(555) 013-4472',
        'Items',
        'Lawn mowing and edging',
        'Hedge trimming',
        'Mulch, per cubic yard',
        'Subtotal',
        'Total',
        'Reject',
        'Approve',
      ];
      expect(inOrder(whole, order), `in this order: ${order.join(' | ')}\nshown: ${whole}`).toBe(
        true,
      );
      expect(whole).toMatch(/Subtotal\s*\$275\.00/);
      expect(whole).toMatch(/Sales tax \(8\.25%\)\s*\$7\.43/);
      expect(whole).toMatch(/Total\s*\$282\.43/);
    });

    it("draws each company phone as a tel: link, and the Customer's phone as text", async () => {
      await open();

      const calls = [...root().querySelectorAll<HTMLAnchorElement>('a[href^="tel:"]')].map(
        (link) => [link.getAttribute('href'), text(link)],
      );
      expect(calls).toEqual([
        ['tel:+15550142290', '(555) 014-2290'],
        ['tel:+15550147731', '(555) 014-7731'],
      ]);
    });

    it('shows each row as its unit price × its quantity, with no status chip', async () => {
      await open();

      const rows = [...root().querySelectorAll('app-document-line')].map((row) => text(row));
      expect(rows).toHaveLength(3);
      expect(rows[0]).toContain('$65.00 × 1');
      expect(rows[1]).toContain('$120.00 × 1');
      expect(rows[2]).toContain('$45.00 × 2');
      expect(root().querySelector('app-status-chip')).toBeNull();
      expect(text(root())).not.toMatch(/Pending|Draft/);
    });

    it('shows S (Service) amber and M (Material) blue, as on the Estimate screen', async () => {
      await open();

      const badges = [...root().querySelectorAll('app-document-line .badge')];
      expect(badges.map((badge) => badge.classList.contains('service'))).toEqual([
        true,
        true,
        false,
      ]);
    });

    it('shows the logo, and the initials when its link no longer opens', async () => {
      getPublicEstimate.mockReturnValue(
        of(
          publicEstimate({
            company: {
              ...publicEstimate().company,
              logoUrl: 'https://blob.example.com/logos/p-1.png?sig=x',
            },
          }),
        ),
      );
      await open();
      const logo = root().querySelector('img');
      expect(logo?.getAttribute('src')).toBe('https://blob.example.com/logos/p-1.png?sig=x');
      expect(text(root())).not.toContain('GL');

      logo!.dispatchEvent(new Event('error'));
      await settle();

      expect(root().querySelector('img')).toBeNull();
      expect(text(root())).toContain('GL');
    });

    it('shows the initials when there is no logo', async () => {
      await open();

      expect(root().querySelector('img')).toBeNull();
      expect(text(root())).toContain('GL');
    });

    it('shows no tax line when nothing is taxable', async () => {
      getPublicEstimate.mockReturnValue(
        of(
          publicEstimate({
            items: publicEstimate().items.slice(0, 2),
            subtotal: 185,
            taxName: undefined,
            taxRate: undefined,
            tax: undefined,
            total: 185,
          }),
        ),
      );

      await open();

      const whole = text(root());
      expect(whole).toMatch(/Subtotal\s*\$185\.00/);
      expect(whole).toMatch(/Total\s*\$185\.00/);
      expect(whole).not.toMatch(TAX_LINE);
    });

    it('sets the robots noindex meta while on the page and removes it when the page is left', async () => {
      await open();
      expect(robots()?.getAttribute('content')).toBe('noindex');

      await harness.navigateByUrl('/other');
      await settle();

      expect(robots()).toBeNull();
    });

    it('puts back a robots meta that was there before when the page is left (review fix)', async () => {
      const before = document.createElement('meta');
      before.name = 'robots';
      before.content = 'nofollow';
      document.head.append(before);
      try {
        await open();
        expect(robots()?.getAttribute('content')).toBe('noindex');

        await harness.navigateByUrl('/other');
        await settle();

        expect(robots()?.getAttribute('content')).toBe('nofollow');
      } finally {
        robots()?.remove();
      }
    });

    it("takes the Provider app's install tags out of <head> while on the page and puts them back after (review fix)", async () => {
      const manifest = document.createElement('link');
      manifest.rel = 'manifest';
      manifest.href = 'manifest.webmanifest';
      const appTitle = document.createElement('meta');
      appTitle.name = 'apple-mobile-web-app-title';
      appTitle.content = 'HandyMate';
      document.head.append(manifest, appTitle);
      const installTags = () =>
        document.head.querySelectorAll(
          'link[rel="manifest"], meta[name="apple-mobile-web-app-title"]',
        );
      try {
        await open();
        expect(installTags()).toHaveLength(0);

        await harness.navigateByUrl('/other');
        await settle();

        expect(installTags()).toHaveLength(2);
      } finally {
        manifest.remove();
        appTitle.remove();
      }
    });

    it('tells a screen reader the Estimate is loading (review fix)', async () => {
      const answer = new Subject<PublicEstimateResponse>();
      getPublicEstimate.mockReturnValueOnce(answer);

      await open();

      const status = [...root().querySelectorAll('[role="status"]')].map((element) =>
        text(element),
      );
      expect(status).toContain('Loading the estimate…');
      answer.next(publicEstimate());
      answer.complete();
      await settle();
      expect(text(root())).not.toContain('Loading the estimate…');
    });

    it('shows "Couldn\'t load." when the first read gets no answer for 15 seconds (review fix)', async () => {
      getPublicEstimate.mockReturnValueOnce(NEVER);

      await open();
      expect(text(root())).not.toContain("Couldn't load.");
      await wait(CUSTOMER_REQUEST_TIMEOUT_MS);

      expect(text(root())).toContain("Couldn't load.");
    });
  });

  describe('the answer', () => {
    it('with no answer yet, shows Reject and Approve, and no dialog or sheet until one is tapped', async () => {
      await open();

      expect(controlsNamed(root(), 'Reject')).toHaveLength(1);
      expect(controlsNamed(root(), 'Approve')).toHaveLength(1);
      expect(text(root())).not.toContain('You approved');
      expect(text(root())).not.toContain('You rejected');
      expect(root().querySelector('[role="alertdialog"], [role="dialog"]')).toBeNull();
      expect(approvePublicEstimate).not.toHaveBeenCalled();
      expect(rejectPublicEstimate).not.toHaveBeenCalled();
      expect(TestBed.inject(Router).url).toBe(`/e/${TOKEN}`);
    });

    it('approved: "You approved this estimate on 12/02/2026." above the sheet, no buttons and no "Approved" row under Total', async () => {
      getPublicEstimate.mockReturnValue(of(publicEstimate({ approvedOn: '2026-12-02' })));

      await open();

      const whole = text(root());
      expect(
        inOrder(whole, ['You approved this estimate on 12/02/2026.', 'Green Lawn Care', 'Total']),
        whole,
      ).toBe(true);
      expect(whole).not.toMatch(/Total\s*\$[\d,.]+\s*Approved/);
      expect(answerButtons()).toEqual([]);
    });

    it('rejected: "You rejected this estimate on 12/02/2026." above the sheet, no buttons, no approved line and no comment', async () => {
      getPublicEstimate.mockReturnValue(
        of(publicEstimate({ notApprovedOn: '2026-12-02', customerComment: 'Skip the hedge.' })),
      );

      await open();

      const whole = text(root());
      expect(
        inOrder(whole, ['You rejected this estimate on 12/02/2026.', 'Green Lawn Care', 'Total']),
        whole,
      ).toBe(true);
      expect(whole).not.toContain('You approved');
      expect(whole).not.toContain('Skip the hedge.');
      expect(answerButtons()).toEqual([]);
    });
  });

  describe('Approve', () => {
    function dialog(): HTMLElement | null {
      return root().querySelector<HTMLElement>('[role="alertdialog"]');
    }

    async function openDialog(): Promise<HTMLElement> {
      const approve = controlsNamed(root(), 'Approve')[0];
      approve.focus();
      await tap(approve, 'Approve');
      return dialog()!;
    }

    it('opens the dialog with the number, the business and the Total, the focus on Not yet, and sends nothing', async () => {
      await open();

      const shown = await openDialog();

      expect(shown).toBeTruthy();
      const whole = text(shown);
      expect(
        inOrder(whole, [
          'Approve this estimate?',
          'Estimate E-0001 from Green Lawn Care',
          'Total $282.43',
          'Yes, approve',
          'Not yet',
        ]),
        whole,
      ).toBe(true);
      expect(document.activeElement).toBe(controlsNamed(shown, 'Not yet')[0]);
      expect(approvePublicEstimate).not.toHaveBeenCalled();
    });

    it('Not yet, Esc and the scrim close it, send nothing and give the focus back to Approve', async () => {
      await open();

      for (const close of [
        async () => tap(controlsNamed(dialog()!, 'Not yet')[0], 'Not yet'),
        async () => {
          dialog()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
          await settle();
        },
        async () => tap(scrimOf('app-confirm-dialog .scrim'), 'scrim'),
      ]) {
        await openDialog();
        await close();

        expect(dialog()).toBeNull();
        expect(document.activeElement).toBe(controlsNamed(root(), 'Approve')[0]);
      }
      expect(approvePublicEstimate).not.toHaveBeenCalled();
    });

    it('Not yet, Esc and the scrim while the answer is on its way leave the dialog open and send once', async () => {
      const answer = new Subject<PublicEstimateResponse>();
      approvePublicEstimate.mockReturnValue(answer);
      await open();
      const shown = await openDialog();
      await tap(controlsNamed(shown, 'Yes, approve')[0], 'Yes, approve');

      await tap(controlsNamed(dialog()!, 'Not yet')[0], 'Not yet');
      dialog()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await settle();
      await tap(scrimOf('app-confirm-dialog .scrim'), 'scrim');

      expect(dialog()).toBeTruthy();
      expect(approvePublicEstimate).toHaveBeenCalledOnce();

      answer.next(publicEstimate({ approvedOn: '2026-12-02', version: 4 }));
      answer.complete();
      await settle();

      expect(dialog()).toBeNull();
      expect(text(root())).toContain('You approved this estimate on 12/02/2026.');
    });

    it('after 409 changed elsewhere the focus is on Approve; after a successful answer it is on the page', async () => {
      approvePublicEstimate.mockReturnValueOnce(
        throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
      );
      await open();
      await tap(controlsNamed(await openDialog(), 'Yes, approve')[0], 'Yes, approve');

      expect(document.activeElement).toBe(controlsNamed(root(), 'Approve')[0]);

      await tap(controlsNamed(await openDialog(), 'Yes, approve')[0], 'Yes, approve');

      expect(text(root())).toContain('You approved this estimate on 12/02/2026.');
      expect(document.activeElement).toBe(root());
    });

    it('409 already answered reads the Estimate again and shows that fresh document', async () => {
      approvePublicEstimate.mockReturnValue(
        throwError(() => ({
          ...problem(409, ApiProblemDetailsCode.Estimate_already_answered),
          answer: { approvedOn: '2026-12-01' },
        })),
      );
      await open();
      getPublicEstimate.mockReturnValue(
        of(publicEstimate({ notApprovedOn: '2026-12-03', customerComment: 'No.', version: 5 })),
      );

      await tap(controlsNamed(await openDialog(), 'Yes, approve')[0], 'Yes, approve');

      expect(getPublicEstimate).toHaveBeenCalledTimes(2);
      expect(text(root())).toContain('You rejected this estimate on 12/03/2026.');
      expect(answerButtons()).toEqual([]);
    });

    it.each([
      { why: 'the read fails', read: () => throwError(() => bare(0)) },
      { why: 'the read has no answer yet', read: () => of(publicEstimate()) },
    ])(
      '409 already answered, and $why: the answer of the problem body is shown',
      async ({ read }) => {
        approvePublicEstimate.mockReturnValue(
          throwError(() => ({
            ...problem(409, ApiProblemDetailsCode.Estimate_already_answered),
            answer: { approvedOn: '2026-12-01' },
          })),
        );
        await open();
        getPublicEstimate.mockReturnValue(read());

        await tap(controlsNamed(await openDialog(), 'Yes, approve')[0], 'Yes, approve');

        expect(text(root())).toContain('You approved this estimate on 12/01/2026.');
        expect(dialog()).toBeNull();
      },
    );

    it('409 already answered with no answer anywhere is a failure to try again', async () => {
      approvePublicEstimate.mockReturnValue(
        throwError(() => problem(409, ApiProblemDetailsCode.Estimate_already_answered)),
      );
      await open();

      await tap(controlsNamed(await openDialog(), 'Yes, approve')[0], 'Yes, approve');

      expect(dialog()).toBeTruthy();
      expect(text(dialog()!)).toContain("Couldn't send. Check your signal and try again.");
      expect(controlsNamed(dialog()!, 'Try again')).toHaveLength(1);
    });

    it('a timeout reads the Estimate once: an answer there is shown, else the dialog stays with Try again', async () => {
      approvePublicEstimate.mockReturnValue(throwError(() => new TimeoutError()));
      await open();
      getPublicEstimate.mockReturnValue(
        of(publicEstimate({ approvedOn: '2026-12-02', version: 4 })),
      );

      await tap(controlsNamed(await openDialog(), 'Yes, approve')[0], 'Yes, approve');

      expect(getPublicEstimate).toHaveBeenCalledTimes(2);
      expect(dialog()).toBeNull();
      expect(text(root())).toContain('You approved this estimate on 12/02/2026.');
    });

    it('a timeout whose re-read has no answer keeps the dialog with Try again, and no signal never re-reads', async () => {
      await open();
      for (const error of [new TimeoutError(), bare(0)]) {
        approvePublicEstimate.mockReturnValueOnce(throwError(() => error));
        const reads = getPublicEstimate.mock.calls.length;
        await tap(controlsNamed(await openDialog(), 'Yes, approve')[0], 'Yes, approve');

        expect(text(dialog()!)).toContain("Couldn't send. Check your signal and try again.");
        expect(getPublicEstimate.mock.calls.length - reads).toBe(
          error instanceof TimeoutError ? 1 : 0,
        );
        await tap(controlsNamed(dialog()!, 'Not yet')[0], 'Not yet');
      }
    });

    it('another 4xx (a 400 on the version) closes the dialog and reads the Estimate again; a 429 keeps it with Try again', async () => {
      approvePublicEstimate.mockReturnValueOnce(
        throwError(() => problem(400, ApiProblemDetailsCode.Validation_failed)),
      );
      await open();

      await tap(controlsNamed(await openDialog(), 'Yes, approve')[0], 'Yes, approve');

      expect(dialog()).toBeNull();
      expect(getPublicEstimate).toHaveBeenCalledTimes(2);
      expect(text(root())).not.toContain("Couldn't send");
      expect(controlsNamed(root(), 'Approve')).toHaveLength(1);

      approvePublicEstimate.mockReturnValueOnce(throwError(() => bare(429)));
      await tap(controlsNamed(await openDialog(), 'Yes, approve')[0], 'Yes, approve');

      expect(text(dialog()!)).toContain("Couldn't send. Check your signal and try again.");
      expect(getPublicEstimate).toHaveBeenCalledTimes(2);
    });

    it('a 400 with a comment field error on Approve closes the dialog and reads the Estimate again', async () => {
      approvePublicEstimate.mockReturnValueOnce(
        throwError(() => ({
          ...problem(400, ApiProblemDetailsCode.Validation_failed),
          errors: [{ field: 'comment', code: ApiProblemDetailsCode.Estimate_comment_required }],
        })),
      );
      await open();

      await tap(controlsNamed(await openDialog(), 'Yes, approve')[0], 'Yes, approve');

      expect(dialog()).toBeNull();
      expect(getPublicEstimate).toHaveBeenCalledTimes(2);
      expect(text(root())).not.toContain("Couldn't send");
      expect(controlsNamed(root(), 'Approve')).toHaveLength(1);
    });

    it('an end card or a re-shown document leaves no dialog open', async () => {
      await open();
      await openDialog();
      getPublicEstimateVersion.mockReturnValue(of({ version: 4 }));
      await wait(VERSION_CHECK_INTERVAL_MS);
      expect(text(root())).toContain(UPDATED);
      expect(dialog()).toBeTruthy();

      getPublicEstimate.mockReturnValue(of(publicEstimate({ version: 4 })));
      controlsNamed(root(), 'Refresh')[0].click();
      await settle();

      expect(dialog()).toBeNull();

      await openDialog();
      getPublicEstimateVersion.mockReturnValue(throwError(() => NOT_FOUND));
      await setVisibility('hidden');
      await setVisibility('visible');

      expect(text(root())).toBe(EXPIRED);
      expect(dialog()).toBeNull();
    });

    it('Yes, approve sends the loaded version once even when tapped twice, then shows the green line and no buttons', async () => {
      const answer = new Subject<PublicEstimateResponse>();
      approvePublicEstimate.mockReturnValue(answer);
      await open();
      const shown = await openDialog();

      const yes = controlsNamed(shown, 'Yes, approve')[0];
      await tap(yes, 'Yes, approve');
      await tap(yes, 'Yes, approve');

      expect(approvePublicEstimate).toHaveBeenCalledOnce();
      expect(approvePublicEstimate).toHaveBeenCalledWith(TOKEN, { version: 3 });
      expect(yes.getAttribute('aria-busy')).toBe('true');

      answer.next(publicEstimate({ approvedOn: '2026-12-02', version: 4 }));
      answer.complete();
      await settle();

      expect(dialog()).toBeNull();
      expect(text(root())).toContain('You approved this estimate on 12/02/2026.');
      expect(answerButtons()).toEqual([]);
      expect(getPublicEstimate).toHaveBeenCalledOnce();
    });

    it('409 changed elsewhere: the dialog closes and the banner "This estimate was just updated." with Refresh shows; Refresh reads the latest', async () => {
      approvePublicEstimate.mockReturnValue(
        throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
      );
      await open();
      await tap(controlsNamed(await openDialog(), 'Yes, approve')[0], 'Yes, approve');

      expect(dialog()).toBeNull();
      expect(text(root())).toContain(UPDATED);
      expect(controlsNamed(root(), 'Approve')).toHaveLength(1);

      getPublicEstimate.mockReturnValue(of(publicEstimate({ version: 4 })));
      await tap(controlsNamed(root(), 'Refresh')[0], 'Refresh');

      expect(getPublicEstimate).toHaveBeenCalledTimes(2);
      expect(text(root())).not.toContain(UPDATED);
    });

    it('409 already answered: shows the saved answer, as approved or rejected, with no buttons and no error', async () => {
      for (const [answer, line] of [
        [{ approvedOn: '2026-12-01' }, 'You approved this estimate on 12/01/2026.'],
        [
          { notApprovedOn: '2026-12-01', customerComment: 'No.' },
          'You rejected this estimate on 12/01/2026.',
        ],
      ] as const) {
        approvePublicEstimate.mockReturnValue(
          throwError(() => ({
            ...problem(409, ApiProblemDetailsCode.Estimate_already_answered),
            answer,
          })),
        );
        await harness.navigateByUrl('/other');
        await open();
        await tap(controlsNamed(await openDialog(), 'Yes, approve')[0], 'Yes, approve');

        expect(dialog()).toBeNull();
        expect(text(root())).toContain(line);
        expect(text(root())).not.toContain('already answered');
        expect(answerButtons()).toEqual([]);
      }
    });

    it.each([
      { why: '404', error: NOT_FOUND, card: EXPIRED },
      { why: '410', error: GONE, card: CANCELED },
    ])('$why: only the card "$card"', async ({ error, card }) => {
      approvePublicEstimate.mockReturnValue(throwError(() => error));
      await open();
      await tap(controlsNamed(await openDialog(), 'Yes, approve')[0], 'Yes, approve');

      expect(text(root())).toBe(card);
    });

    it.each([
      { why: 'no signal', error: bare(0) },
      { why: '500', error: problem(500, ApiProblemDetailsCode.Server_unexpected) },
      { why: 'a timeout', error: new TimeoutError() },
    ])(
      '$why: the dialog stays with "Couldn\'t send…" and Try again in place of Yes, approve, which sends again',
      async ({ error }) => {
        approvePublicEstimate.mockReturnValueOnce(throwError(() => error));
        await open();
        const shown = await openDialog();

        await tap(controlsNamed(shown, 'Yes, approve')[0], 'Yes, approve');

        expect(dialog()).toBeTruthy();
        expect(text(dialog()!)).toContain("Couldn't send. Check your signal and try again.");
        expect(controlsNamed(dialog()!, 'Yes, approve')).toHaveLength(0);

        await tap(controlsNamed(dialog()!, 'Try again')[0], 'Try again');

        expect(approvePublicEstimate).toHaveBeenCalledTimes(2);
        expect(dialog()).toBeNull();
        expect(text(root())).toContain('You approved this estimate on 12/02/2026.');
      },
    );
  });

  describe('Reject', () => {
    const LONG = 'x'.repeat(1001);

    function sheet(): HTMLElement | null {
      return root().querySelector<HTMLElement>('[role="dialog"]');
    }

    function field(): HTMLTextAreaElement {
      return sheet()!.querySelector('textarea')!;
    }

    async function typeComment(value: string): Promise<void> {
      field().value = value;
      field().dispatchEvent(new Event('input', { bubbles: true }));
      await settle();
    }

    async function openSheet(): Promise<HTMLElement> {
      const reject = controlsNamed(root(), 'Reject')[0];
      reject.focus();
      await tap(reject, 'Reject');
      return sheet()!;
    }

    function sendButton(): HTMLElement {
      return controlsNamed(sheet()!, 'Send')[0];
    }

    it('opens "What would you like changed?" with a text area, the hint and Send, which is inactive while the comment is empty or only spaces', async () => {
      await open();

      const shown = await openSheet();

      const whole = text(shown);
      expect(whole).toContain('What would you like changed?');
      expect(whole).toContain('Required · up to 1,000 characters');
      expect(field()).toBeTruthy();
      expect(controlsNamed(shown, 'Close')).toHaveLength(1);
      expect(isInactive(sendButton())).toBe(true);

      await typeComment('   ');
      expect(isInactive(sendButton())).toBe(true);

      await typeComment('Skip the hedge.');
      expect(isInactive(sendButton())).toBe(false);
      expect(rejectPublicEstimate).not.toHaveBeenCalled();
    });

    it('Send sends the loaded version and the trimmed comment once, then shows the amber line and no buttons', async () => {
      const answer = new Subject<PublicEstimateResponse>();
      rejectPublicEstimate.mockReturnValue(answer);
      await open();
      await openSheet();
      await typeComment('  Skip the hedge.\nCall me first.  ');

      await tap(sendButton(), 'Send');
      await tap(sendButton(), 'Send');

      expect(rejectPublicEstimate).toHaveBeenCalledOnce();
      expect(rejectPublicEstimate).toHaveBeenCalledWith(TOKEN, {
        version: 3,
        comment: 'Skip the hedge.\nCall me first.',
      });

      answer.next(publicEstimate({ notApprovedOn: '2026-12-02', version: 4 }));
      answer.complete();
      await settle();

      expect(sheet()).toBeNull();
      expect(text(root())).toContain('You rejected this estimate on 12/02/2026.');
      expect(answerButtons()).toEqual([]);
    });

    it('after a Revise and Refresh the next Reject opens with an empty field and Send inactive (Bug-027)', async () => {
      rejectPublicEstimate.mockReturnValue(
        of(publicEstimate({ notApprovedOn: '2026-12-02', version: 4 })),
      );
      await open();
      await openSheet();
      await typeComment('Skip the hedge.');
      expect(field().value).toBe('Skip the hedge.');
      await tap(sendButton(), 'Send');
      expect(rejectPublicEstimate).toHaveBeenCalledExactlyOnceWith(TOKEN, {
        version: 3,
        comment: 'Skip the hedge.',
      });

      getPublicEstimateVersion.mockReturnValue(of({ version: 5 }));
      await wait(VERSION_CHECK_INTERVAL_MS);
      getPublicEstimate.mockReturnValue(of(publicEstimate({ version: 5 })));
      await tap(controlsNamed(root(), 'Refresh')[0], 'Refresh');
      await openSheet();

      expect(field().value).toBe('');
      expect(isInactive(sendButton())).toBe(true);
    });

    it.each([
      { why: 'a timeout whose read finds it rejected', error: () => new TimeoutError() },
      {
        why: '409 already answered',
        error: () => problem(409, ApiProblemDetailsCode.Estimate_already_answered),
      },
    ])(
      'a rejection saved after $why clears the comment: the next Reject opens empty (Bug-027)',
      async ({ error }) => {
        rejectPublicEstimate.mockReturnValue(throwError(error));
        await open();
        await openSheet();
        await typeComment('Skip the hedge.');
        getPublicEstimate.mockReturnValue(
          of(publicEstimate({ notApprovedOn: '2026-12-02', customerComment: 'x', version: 4 })),
        );
        await tap(sendButton(), 'Send');
        expect(text(root())).toContain('You rejected this estimate on 12/02/2026.');

        getPublicEstimateVersion.mockReturnValue(of({ version: 5 }));
        await wait(VERSION_CHECK_INTERVAL_MS);
        getPublicEstimate.mockReturnValue(of(publicEstimate({ version: 5 })));
        await tap(controlsNamed(root(), 'Refresh')[0], 'Refresh');
        await openSheet();

        expect(field().value).toBe('');
        expect(isInactive(sendButton())).toBe(true);
      },
    );

    it('a failed Send keeps the comment: closed and opened again, the field still has it', async () => {
      rejectPublicEstimate.mockReturnValue(throwError(() => bare(503)));
      await open();
      await openSheet();
      await typeComment('Skip the hedge.');
      await tap(sendButton(), 'Send');
      expect(text(sheet()!)).toContain("Couldn't send.");

      await tap(controlsNamed(sheet()!, 'Close')[0], 'Close');
      await openSheet();

      expect(field().value).toBe('Skip the hedge.');
    });

    it('closing with ✕, Esc or the scrim while the answer is on its way leaves the sheet open and sends once', async () => {
      const answer = new Subject<PublicEstimateResponse>();
      rejectPublicEstimate.mockReturnValue(answer);
      await open();
      await openSheet();
      await typeComment('Skip the hedge.');
      await tap(sendButton(), 'Send');

      await tap(controlsNamed(sheet()!, 'Close')[0], 'Close');
      sheet()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await settle();
      await tap(scrimOf('app-sheet .scrim'), 'scrim');

      expect(sheet()).toBeTruthy();
      expect(rejectPublicEstimate).toHaveBeenCalledOnce();

      answer.next(publicEstimate({ notApprovedOn: '2026-12-02', version: 4 }));
      answer.complete();
      await settle();

      expect(sheet()).toBeNull();
      expect(text(root())).toContain('You rejected this estimate on 12/02/2026.');
    });

    it('after 409 changed elsewhere the focus is on Reject; after a successful answer it is on the page', async () => {
      rejectPublicEstimate.mockReturnValueOnce(
        throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
      );
      await open();
      await openSheet();
      await typeComment('Skip the hedge.');
      await tap(sendButton(), 'Send');

      expect(document.activeElement).toBe(controlsNamed(root(), 'Reject')[0]);

      await openSheet();
      await tap(sendButton(), 'Send');

      expect(text(root())).toContain('You rejected this estimate on 12/02/2026.');
      expect(document.activeElement).toBe(root());
    });

    it('shows the error above the hint and the no-signal line with its icon in the footer above Try again', async () => {
      rejectPublicEstimate.mockReturnValueOnce(throwError(() => bare(0)));
      await open();
      await openSheet();
      await typeComment(LONG);
      await tap(sendButton(), 'Send');

      expect(
        inOrder(text(sheet()!), ['This is too long.', 'Required · up to 1,000 characters']),
      ).toBe(true);

      await typeComment('Skip the hedge.');
      await tap(sendButton(), 'Send');

      const footer = sheet()!.querySelector<HTMLElement>('.footer')!;
      expect(inOrder(text(footer), ["Couldn't send.", 'Try again'])).toBe(true);
      expect(footer.querySelector('[role="alert"] app-icon')).not.toBeNull();
    });

    it('409 already answered reads the Estimate again and shows that fresh document', async () => {
      rejectPublicEstimate.mockReturnValue(
        throwError(() => ({
          ...problem(409, ApiProblemDetailsCode.Estimate_already_answered),
          answer: { notApprovedOn: '2026-12-01', customerComment: 'x' },
        })),
      );
      await open();
      await openSheet();
      await typeComment('Skip the hedge.');
      getPublicEstimate.mockReturnValue(
        of(publicEstimate({ approvedOn: '2026-12-03', version: 5 })),
      );

      await tap(sendButton(), 'Send');

      expect(getPublicEstimate).toHaveBeenCalledTimes(2);
      expect(sheet()).toBeNull();
      expect(text(root())).toContain('You approved this estimate on 12/03/2026.');
    });

    it('a timeout with an answer on the re-read shows it; another 4xx closes the sheet and reads again; a 429 keeps it', async () => {
      await open();
      await openSheet();
      await typeComment('Skip the hedge.');

      rejectPublicEstimate.mockReturnValueOnce(
        throwError(() => problem(400, ApiProblemDetailsCode.Validation_failed)),
      );
      await tap(sendButton(), 'Send');
      expect(sheet()).toBeNull();
      expect(getPublicEstimate).toHaveBeenCalledTimes(2);

      await openSheet();
      rejectPublicEstimate.mockReturnValueOnce(throwError(() => bare(429)));
      await tap(sendButton(), 'Send');
      expect(text(sheet()!)).toContain("Couldn't send. Check your signal and try again.");

      rejectPublicEstimate.mockReturnValueOnce(throwError(() => new TimeoutError()));
      getPublicEstimate.mockReturnValue(
        of(publicEstimate({ notApprovedOn: '2026-12-02', customerComment: 'x', version: 4 })),
      );
      await tap(controlsNamed(sheet()!, 'Try again')[0], 'Try again');

      expect(sheet()).toBeNull();
      expect(text(root())).toContain('You rejected this estimate on 12/02/2026.');
    });

    it('an end card leaves no sheet open', async () => {
      await open();
      await openSheet();
      getPublicEstimateVersion.mockReturnValue(throwError(() => GONE));

      await setVisibility('hidden');
      await setVisibility('visible');

      expect(text(root())).toBe(CANCELED);
      expect(sheet()).toBeNull();
    });

    it('sends markup as text and never renders it as HTML', async () => {
      await open();
      await openSheet();
      await typeComment('<img src=x onerror=alert(1)><b>no</b>');

      await tap(sendButton(), 'Send');

      expect(rejectPublicEstimate).toHaveBeenCalledWith(TOKEN, {
        version: 3,
        comment: '<img src=x onerror=alert(1)><b>no</b>',
      });
      expect(root().querySelector('img, b')).toBeNull();
    });

    it('over 1,000 characters after trimming: "This is too long. Please shorten it." under the field and nothing is sent; 1,000 is sent', async () => {
      await open();
      await openSheet();

      await typeComment(`  ${LONG}  `);
      await tap(sendButton(), 'Send');

      expect(text(sheet()!)).toContain('This is too long. Please shorten it.');
      expect(field().getAttribute('aria-invalid')).toBe('true');
      expect(rejectPublicEstimate).not.toHaveBeenCalled();

      await typeComment(`  ${'x'.repeat(1000)}  `);
      expect(text(sheet()!)).not.toContain('This is too long.');
      await tap(sendButton(), 'Send');

      expect(rejectPublicEstimate).toHaveBeenCalledOnce();
    });

    it('✕, Esc, and the scrim close it, send nothing, give the focus to Reject, and the text is back on reopen', async () => {
      await open();

      for (const close of [
        async () => tap(controlsNamed(sheet()!, 'Close')[0], 'Close'),
        async () => {
          sheet()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
          await settle();
        },
        async () => tap(scrimOf('app-sheet .scrim'), 'scrim'),
      ]) {
        await openSheet();
        if (field().value === '') {
          await typeComment('Skip the hedge.');
        }
        await close();

        expect(sheet()).toBeNull();
        expect(document.activeElement).toBe(controlsNamed(root(), 'Reject')[0]);

        await openSheet();
        expect(field().value).toBe('Skip the hedge.');
        expect(document.activeElement).toBe(field());
      }
      expect(rejectPublicEstimate).not.toHaveBeenCalled();
    });

    it('409 changed elsewhere: the sheet closes and the banner shows, the comment kept', async () => {
      rejectPublicEstimate.mockReturnValue(
        throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
      );
      await open();
      await openSheet();
      await typeComment('Skip the hedge.');

      await tap(sendButton(), 'Send');

      expect(sheet()).toBeNull();
      expect(text(root())).toContain(UPDATED);
      expect(controlsNamed(root(), 'Refresh')).toHaveLength(1);
      await openSheet();
      expect(field().value).toBe('Skip the hedge.');
    });

    it('409 already answered: shows the saved answer with no buttons', async () => {
      rejectPublicEstimate.mockReturnValue(
        throwError(() => ({
          ...problem(409, ApiProblemDetailsCode.Estimate_already_answered),
          answer: { approvedOn: '2026-12-01' },
        })),
      );
      await open();
      await openSheet();
      await typeComment('Skip the hedge.');

      await tap(sendButton(), 'Send');

      expect(sheet()).toBeNull();
      expect(text(root())).toContain('You approved this estimate on 12/01/2026.');
      expect(answerButtons()).toEqual([]);
    });

    it('410: only "This estimate was canceled."', async () => {
      rejectPublicEstimate.mockReturnValue(throwError(() => GONE));
      await open();
      await openSheet();
      await typeComment('Skip the hedge.');

      await tap(sendButton(), 'Send');

      expect(text(root())).toBe(CANCELED);
    });

    it.each([
      ApiProblemDetailsCode.Estimate_comment_too_long,
      ApiProblemDetailsCode.Estimate_comment_required,
    ])('400 %s on comment: its message under the field, the sheet stays', async (code) => {
      rejectPublicEstimate.mockReturnValue(
        throwError(() => ({
          ...problem(400, ApiProblemDetailsCode.Validation_failed),
          errors: [{ field: 'comment', code }],
        })),
      );
      await open();
      await openSheet();
      await typeComment('Skip the hedge.');

      await tap(sendButton(), 'Send');

      expect(sheet()).toBeTruthy();
      expect(text(sheet()!)).toContain(
        code === ApiProblemDetailsCode.Estimate_comment_too_long
          ? 'This is too long. Please shorten it.'
          : 'Please tell us what to change.',
      );
      expect(text(sheet()!)).not.toContain("Couldn't send");
    });

    it('no signal: the sheet stays with "Couldn\'t send…" and Try again in place of Send, the comment stays, and Try again sends again', async () => {
      rejectPublicEstimate.mockReturnValueOnce(throwError(() => bare(0)));
      await open();
      await openSheet();
      await typeComment('Skip the hedge.');

      await tap(sendButton(), 'Send');

      expect(text(sheet()!)).toContain("Couldn't send. Check your signal and try again.");
      expect(controlsNamed(sheet()!, 'Send')).toHaveLength(0);
      expect(field().value).toBe('Skip the hedge.');

      await tap(controlsNamed(sheet()!, 'Try again')[0], 'Try again');

      expect(rejectPublicEstimate).toHaveBeenCalledTimes(2);
      expect(sheet()).toBeNull();
      expect(text(root())).toContain('You rejected this estimate on 12/02/2026.');
    });
  });

  describe('not found', () => {
    it('404: only "This link has expired."', async () => {
      getPublicEstimate.mockReturnValue(throwError(() => NOT_FOUND));

      await open();

      expect(text(root())).toBe(EXPIRED);
      expect(root().querySelector('app-document-sheet')).toBeNull();
      expect(root().querySelectorAll('button, a')).toHaveLength(0);
    });

    it('404 with no problem body: the same card', async () => {
      getPublicEstimate.mockReturnValue(throwError(() => bare(404)));

      await open();

      expect(text(root())).toBe(EXPIRED);
    });

    it('410: only "This estimate was canceled."', async () => {
      getPublicEstimate.mockReturnValue(throwError(() => GONE));

      await open();

      expect(text(root())).toBe(CANCELED);
      expect(root().querySelector('app-document-sheet')).toBeNull();
      expect(root().querySelectorAll('button, a')).toHaveLength(0);
    });

    it('checks no version on an end state', async () => {
      getPublicEstimate.mockReturnValue(throwError(() => NOT_FOUND));
      await open();

      await wait(2 * VERSION_CHECK_INTERVAL_MS);
      await setVisibility('hidden');
      await setVisibility('visible');

      expect(getPublicEstimateVersion).not.toHaveBeenCalled();
    });
  });

  describe('no signal', () => {
    it.each([
      { why: 'no answer (status 0)', error: bare(0) },
      { why: '429', error: problem(429, ApiProblemDetailsCode.Server_unexpected) },
      { why: '429 with no body', error: bare(429) },
      { why: '500', error: problem(500, ApiProblemDetailsCode.Server_unexpected) },
      { why: '503 with no body', error: bare(503) },
    ])(
      '$why: "Couldn\'t load.", the grey line and Try again, which reads again',
      async ({ error }) => {
        getPublicEstimate.mockReturnValueOnce(throwError(() => error));

        await open();

        const whole = text(root());
        expect(whole).toContain("Couldn't load.");
        expect(whole).toContain('Check your signal and try again.');
        expect(root().querySelector('app-document-sheet')).toBeNull();
        expect(answerButtons()).toEqual([]);

        await tap(controlsNamed(root(), 'Try again')[0], 'Try again');

        expect(getPublicEstimate).toHaveBeenCalledTimes(2);
        expect(text(root())).toContain('Estimate E-0001');
        expect(text(root())).not.toContain("Couldn't load.");
      },
    );

    it('moves the focus to the title of the card', async () => {
      getPublicEstimate.mockReturnValue(throwError(() => bare(0)));

      await open();

      expect(document.activeElement && text(document.activeElement)).toBe("Couldn't load.");
    });

    it('Try again that fails again: the focus is on the title of "Couldn\'t load." (review fix)', async () => {
      getPublicEstimate.mockReturnValue(throwError(() => bare(0)));
      await open();

      await tap(controlsNamed(root(), 'Try again')[0], 'Try again');

      expect(document.activeElement && text(document.activeElement)).toBe("Couldn't load.");
    });

    it('Try again that gets a 404: the focus is on the title of "This link has expired." (review fix)', async () => {
      getPublicEstimate.mockReturnValueOnce(throwError(() => bare(0)));
      getPublicEstimate.mockReturnValueOnce(throwError(() => NOT_FOUND));
      await open();

      await tap(controlsNamed(root(), 'Try again')[0], 'Try again');

      expect(text(root())).toBe(EXPIRED);
      expect(document.activeElement && text(document.activeElement)).toBe(EXPIRED);
    });

    it('Try again that reads the Estimate: the focus is on the page, not on <body> (review fix)', async () => {
      getPublicEstimate.mockReturnValueOnce(throwError(() => bare(0)));
      await open();

      await tap(controlsNamed(root(), 'Try again')[0], 'Try again');

      expect(text(root())).toContain('Estimate E-0001');
      expect(document.activeElement).toBe(root());
    });
  });

  describe('change while open', () => {
    it('asks for the version every 60 seconds and shows the banner with Refresh for a higher one; the bar stays', async () => {
      await open();

      await wait(VERSION_CHECK_INTERVAL_MS - 1);
      expect(getPublicEstimateVersion).not.toHaveBeenCalled();
      await wait(1);
      expect(getPublicEstimateVersion).toHaveBeenCalledOnce();
      expect(getPublicEstimateVersion).toHaveBeenCalledWith(TOKEN);
      expect(text(root())).not.toContain(UPDATED);

      getPublicEstimateVersion.mockReturnValue(of({ version: 4 }));
      await wait(VERSION_CHECK_INTERVAL_MS);

      const whole = text(root());
      expect(inOrder(whole, [UPDATED, UPDATED_LINE, 'Refresh', 'Green Lawn Care']), whole).toBe(
        true,
      );
      expect(controlsNamed(root(), 'Refresh')).toHaveLength(1);
      expect(controlsNamed(root(), 'Reject')).toHaveLength(1);
      expect(controlsNamed(root(), 'Approve')).toHaveLength(1);
    });

    it('shows no banner for the same version', async () => {
      await open();

      await wait(3 * VERSION_CHECK_INTERVAL_MS);

      expect(getPublicEstimateVersion).toHaveBeenCalledTimes(3);
      expect(text(root())).not.toContain(UPDATED);
    });

    it('checks when the tab comes back into view', async () => {
      getPublicEstimateVersion.mockReturnValue(of({ version: 4 }));
      await open();

      await setVisibility('hidden');
      await setVisibility('visible');

      expect(getPublicEstimateVersion).toHaveBeenCalledOnce();
      expect(text(root())).toContain(UPDATED);
    });

    it('checks nothing while the tab is hidden, and every 60 seconds again once it is back', async () => {
      await open();

      await setVisibility('hidden');
      await wait(3 * VERSION_CHECK_INTERVAL_MS);
      expect(getPublicEstimateVersion).not.toHaveBeenCalled();

      await setVisibility('visible');
      expect(getPublicEstimateVersion).toHaveBeenCalledTimes(1);
      await wait(VERSION_CHECK_INTERVAL_MS);
      expect(getPublicEstimateVersion).toHaveBeenCalledTimes(2);
    });

    it('asks one at a time: no new check while one is on its way', async () => {
      const answer = new Subject<PublicEstimateVersionResponse>();
      getPublicEstimateVersion.mockReturnValue(answer);
      await open();

      // Within the 15-second time limit of a read (CUSTOMER_REQUEST_TIMEOUT_MS), the return to the tab starts nothing.
      await wait(VERSION_CHECK_INTERVAL_MS);
      await setVisibility('hidden');
      await setVisibility('visible');
      await wait(CUSTOMER_REQUEST_TIMEOUT_MS - 1_000);
      expect(getPublicEstimateVersion).toHaveBeenCalledOnce();

      answer.next({ version: 3 });
      answer.complete();
      await settle();
      getPublicEstimateVersion.mockReturnValue(of({ version: 3 }));
      await wait(VERSION_CHECK_INTERVAL_MS);
      expect(getPublicEstimateVersion).toHaveBeenCalledTimes(2);
    });

    it('Refresh reads the Estimate again: the new version shows and the banner goes', async () => {
      getPublicEstimateVersion.mockReturnValue(of({ version: 4 }));
      await open();
      await wait(VERSION_CHECK_INTERVAL_MS);
      getPublicEstimate.mockReturnValue(
        of(publicEstimate({ version: 4, subtotal: 320, tax: 7.43, total: 327.43 })),
      );

      await tap(controlsNamed(root(), 'Refresh')[0], 'Refresh');

      expect(getPublicEstimate).toHaveBeenCalledTimes(2);
      const whole = text(root());
      expect(whole).toMatch(/Total\s*\$327\.43/);
      expect(whole).not.toContain(UPDATED);
      expect(controlsNamed(root(), 'Approve')).toHaveLength(1);

      // Version 4 is now the one shown: the next check finds nothing new.
      await wait(VERSION_CHECK_INTERVAL_MS);
      expect(text(root())).not.toContain(UPDATED);
    });

    it('Refresh is busy while it reads', async () => {
      getPublicEstimateVersion.mockReturnValue(of({ version: 4 }));
      await open();
      await wait(VERSION_CHECK_INTERVAL_MS);
      const answer = new Subject<PublicEstimateResponse>();
      getPublicEstimate.mockReturnValue(answer);

      await tap(controlsNamed(root(), 'Refresh')[0], 'Refresh');

      const refresh = controlsNamed(root(), 'Refresh')[0] as HTMLButtonElement;
      expect(refresh.disabled || refresh.getAttribute('aria-busy') === 'true').toBe(true);
      answer.next(publicEstimate({ version: 4 }));
      answer.complete();
      await settle();
      expect(text(root())).not.toContain(UPDATED);
    });

    it('a failed Refresh keeps the banner and the document, and Refresh can be tapped again', async () => {
      getPublicEstimateVersion.mockReturnValue(of({ version: 4 }));
      await open();
      await wait(VERSION_CHECK_INTERVAL_MS);
      getPublicEstimate.mockReturnValue(throwError(() => bare(0)));

      await tap(controlsNamed(root(), 'Refresh')[0], 'Refresh');

      const whole = text(root());
      expect(whole).toContain(UPDATED);
      expect(whole).toMatch(/Total\s*\$282\.43/);
      expect(whole).not.toContain("Couldn't load.");
      const refresh = controlsNamed(root(), 'Refresh')[0] as HTMLButtonElement;
      expect(refresh.disabled).toBe(false);

      getPublicEstimate.mockReturnValue(of(publicEstimate({ version: 4 })));
      await tap(refresh, 'Refresh');
      expect(getPublicEstimate).toHaveBeenCalledTimes(3);
      expect(text(root())).not.toContain(UPDATED);
    });

    it.each([
      { status: 404, error: NOT_FOUND, card: EXPIRED },
      { status: 410, error: GONE, card: CANCELED },
    ])('a check that answers $status switches to "$card"', async ({ error, card }) => {
      await open();
      getPublicEstimateVersion.mockReturnValue(throwError(() => error));

      await wait(VERSION_CHECK_INTERVAL_MS);

      expect(text(root())).toBe(card);
      await wait(VERSION_CHECK_INTERVAL_MS);
      expect(getPublicEstimateVersion).toHaveBeenCalledOnce();
    });

    it('ignores any other failed check, and the next one tries again', async () => {
      await open();
      getPublicEstimateVersion.mockReturnValueOnce(throwError(() => bare(0)));
      getPublicEstimateVersion.mockReturnValueOnce(throwError(() => bare(429)));

      await wait(2 * VERSION_CHECK_INTERVAL_MS);

      expect(text(root())).toContain('Estimate E-0001');
      expect(text(root())).not.toContain("Couldn't load.");
      getPublicEstimateVersion.mockReturnValue(of({ version: 4 }));
      await wait(VERSION_CHECK_INTERVAL_MS);
      expect(getPublicEstimateVersion).toHaveBeenCalledTimes(3);
      expect(text(root())).toContain(UPDATED);
    });

    it.each([
      { status: 404, error: NOT_FOUND, card: EXPIRED },
      { status: 410, error: GONE, card: CANCELED },
    ])('a Refresh that answers $status switches to "$card"', async ({ error, card }) => {
      getPublicEstimateVersion.mockReturnValue(of({ version: 4 }));
      await open();
      await wait(VERSION_CHECK_INTERVAL_MS);
      getPublicEstimate.mockReturnValue(throwError(() => error));

      await tap(controlsNamed(root(), 'Refresh')[0], 'Refresh');

      expect(text(root())).toBe(card);
      expect(root().querySelector('app-document-sheet')).toBeNull();
    });

    it('keeps "This estimate was canceled." when a check ends the page while Refresh is reading', async () => {
      getPublicEstimateVersion.mockReturnValue(of({ version: 4 }));
      await open();
      await wait(VERSION_CHECK_INTERVAL_MS);
      const answer = new Subject<PublicEstimateResponse>();
      getPublicEstimate.mockReturnValue(answer);
      await tap(controlsNamed(root(), 'Refresh')[0], 'Refresh');

      // The check comes from the return to the tab, inside the 15-second time limit of the Refresh read.
      getPublicEstimateVersion.mockReturnValue(throwError(() => GONE));
      await setVisibility('hidden');
      await setVisibility('visible');
      expect(text(root())).toBe(CANCELED);

      answer.next(publicEstimate({ version: 4 }));
      answer.complete();
      await settle();

      expect(text(root())).toBe(CANCELED);
      expect(answerButtons()).toEqual([]);
    });

    it('moves the focus from Approve to the title of the card when a check answers 410', async () => {
      await open();
      controlsNamed(root(), 'Approve')[0].focus();
      getPublicEstimateVersion.mockReturnValue(throwError(() => GONE));

      await wait(VERSION_CHECK_INTERVAL_MS);

      expect(document.activeElement && text(document.activeElement)).toBe(CANCELED);
    });

    it('keeps the focus on the page after a successful Refresh', async () => {
      getPublicEstimateVersion.mockReturnValue(of({ version: 4 }));
      await open();
      await wait(VERSION_CHECK_INTERVAL_MS);
      getPublicEstimate.mockReturnValue(of(publicEstimate({ version: 4 })));

      await tap(controlsNamed(root(), 'Refresh')[0], 'Refresh');

      expect(text(root())).not.toContain(UPDATED);
      expect(document.activeElement).toBe(root());
      expect(document.activeElement).not.toBe(document.body);
    });

    it('keeps the card a check showed when a Refresh on its way then fails with a 404 (review fix)', async () => {
      getPublicEstimateVersion.mockReturnValue(of({ version: 4 }));
      await open();
      await wait(VERSION_CHECK_INTERVAL_MS);
      const answer = new Subject<PublicEstimateResponse>();
      getPublicEstimate.mockReturnValue(answer);
      await tap(controlsNamed(root(), 'Refresh')[0], 'Refresh');
      // The check comes from the return to the tab, inside the 15-second time limit of the Refresh read.
      getPublicEstimateVersion.mockReturnValue(throwError(() => GONE));
      await setVisibility('hidden');
      await setVisibility('visible');
      const title = document.activeElement;
      expect(text(root())).toBe(CANCELED);

      answer.error(NOT_FOUND);
      await settle();

      expect(text(root())).toBe(CANCELED);
      expect(document.activeElement).toBe(title);
    });

    it('keeps the banner when Refresh brings a version older than one a check saw (review fix)', async () => {
      getPublicEstimateVersion.mockReturnValue(of({ version: 5 }));
      await open();
      await wait(VERSION_CHECK_INTERVAL_MS);
      getPublicEstimate.mockReturnValue(of(publicEstimate({ version: 4 })));

      await tap(controlsNamed(root(), 'Refresh')[0], 'Refresh');

      expect(text(root())).toContain(UPDATED);
      getPublicEstimate.mockReturnValue(of(publicEstimate({ version: 5 })));
      await tap(controlsNamed(root(), 'Refresh')[0], 'Refresh');
      expect(text(root())).not.toContain(UPDATED);
    });

    it('lets the next check run when one gets no answer for 15 seconds (review fix)', async () => {
      await open();
      getPublicEstimateVersion.mockReturnValueOnce(NEVER);
      getPublicEstimateVersion.mockReturnValue(of({ version: 4 }));

      await wait(VERSION_CHECK_INTERVAL_MS);
      expect(text(root())).not.toContain(UPDATED);
      await wait(VERSION_CHECK_INTERVAL_MS);

      expect(getPublicEstimateVersion).toHaveBeenCalledTimes(2);
      expect(text(root())).toContain(UPDATED);
    });

    it('stops the 60-second check while the banner is up; a return to the tab still checks; Refresh starts it again', async () => {
      getPublicEstimateVersion.mockReturnValue(of({ version: 4 }));
      await open();
      await wait(VERSION_CHECK_INTERVAL_MS);
      expect(text(root())).toContain(UPDATED);

      await wait(3 * VERSION_CHECK_INTERVAL_MS);
      expect(getPublicEstimateVersion).toHaveBeenCalledOnce();

      await setVisibility('hidden');
      await setVisibility('visible');
      expect(getPublicEstimateVersion).toHaveBeenCalledTimes(2);

      getPublicEstimate.mockReturnValue(of(publicEstimate({ version: 4 })));
      await tap(controlsNamed(root(), 'Refresh')[0], 'Refresh');
      expect(text(root())).not.toContain(UPDATED);
      await wait(VERSION_CHECK_INTERVAL_MS);
      expect(getPublicEstimateVersion).toHaveBeenCalledTimes(3);
    });

    it('stops after 60 minutes with no activity; a tap on the page checks at once and starts it again', async () => {
      await open();

      await wait(IDLE_STOP_MS);
      const checks = IDLE_STOP_MS / VERSION_CHECK_INTERVAL_MS;
      expect(getPublicEstimateVersion).toHaveBeenCalledTimes(checks);
      await wait(5 * VERSION_CHECK_INTERVAL_MS);
      expect(getPublicEstimateVersion).toHaveBeenCalledTimes(checks);

      getPublicEstimateVersion.mockReturnValue(of({ version: 4 }));
      root().dispatchEvent(new Event('pointerdown', { bubbles: true }));
      await settle();
      expect(getPublicEstimateVersion).toHaveBeenCalledTimes(checks + 1);
      expect(text(root())).toContain(UPDATED);
    });

    it('starts the stopped check again when the tab comes back into view after 60 idle minutes', async () => {
      await open();
      await wait(IDLE_STOP_MS + VERSION_CHECK_INTERVAL_MS);
      const checks = IDLE_STOP_MS / VERSION_CHECK_INTERVAL_MS;

      await setVisibility('hidden');
      await setVisibility('visible');
      expect(getPublicEstimateVersion).toHaveBeenCalledTimes(checks + 1);
      await wait(VERSION_CHECK_INTERVAL_MS);
      expect(getPublicEstimateVersion).toHaveBeenCalledTimes(checks + 2);
    });

    it.each(['keydown', 'wheel'])(
      'a %s on the page counts as activity: the check keeps going past 60 minutes',
      async (type) => {
        await open();
        await wait(IDLE_STOP_MS - VERSION_CHECK_INTERVAL_MS);
        root().dispatchEvent(new Event(type, { bubbles: true }));
        await settle();

        await wait(2 * VERSION_CHECK_INTERVAL_MS);

        expect(getPublicEstimateVersion).toHaveBeenCalledTimes(
          IDLE_STOP_MS / VERSION_CHECK_INTERVAL_MS + 1,
        );
      },
    );

    it('sends no check after the page is left', async () => {
      await open();

      await harness.navigateByUrl('/other');
      await settle();
      await wait(2 * VERSION_CHECK_INTERVAL_MS);
      await setVisibility('hidden');
      await setVisibility('visible');

      expect(getPublicEstimateVersion).not.toHaveBeenCalled();
    });
  });
});
