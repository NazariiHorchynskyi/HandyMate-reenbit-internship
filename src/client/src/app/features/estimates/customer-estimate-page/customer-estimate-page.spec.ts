import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { NEVER, Observable, Subject, of, throwError } from 'rxjs';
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
  publicEstimate,
  text,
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
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'e', children: CUSTOMER_ESTIMATE_ROUTES },
          { path: 'other', component: OtherScreen },
        ]),
        {
          provide: PublicEstimatesClient,
          useValue: { getPublicEstimate, getPublicEstimateVersion },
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

      const rows = [...root().querySelectorAll('app-estimate-line')].map((row) => text(row));
      expect(rows).toHaveLength(3);
      expect(rows[0]).toContain('$65.00 × 1');
      expect(rows[1]).toContain('$120.00 × 1');
      expect(rows[2]).toContain('$45.00 × 2');
      expect(root().querySelector('app-status-chip')).toBeNull();
      expect(text(root())).not.toMatch(/Pending|Draft/);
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
    it('with no answer yet, shows Reject and Approve, and a tap on them sends nothing (until 4.8 and 4.9)', async () => {
      await open();

      expect(controlsNamed(root(), 'Reject')).toHaveLength(1);
      expect(controlsNamed(root(), 'Approve')).toHaveLength(1);
      expect(text(root())).not.toContain('You approved');

      await tap(controlsNamed(root(), 'Approve')[0], 'Approve');
      await tap(controlsNamed(root(), 'Reject')[0], 'Reject');

      expect(getPublicEstimate).toHaveBeenCalledOnce();
      expect(TestBed.inject(Router).url).toBe(`/e/${TOKEN}`);
    });

    it('approved: "You approved this estimate on 12/02/2026." above the sheet, no buttons and no "Approved on" under Total', async () => {
      getPublicEstimate.mockReturnValue(of(publicEstimate({ approvedOn: '2026-12-02' })));

      await open();

      const whole = text(root());
      expect(
        inOrder(whole, ['You approved this estimate on 12/02/2026.', 'Green Lawn Care', 'Total']),
        whole,
      ).toBe(true);
      expect(whole).not.toContain('Approved on');
      expect(answerButtons()).toEqual([]);
    });

    it('not approved: the sheet with no buttons and no approved line', async () => {
      getPublicEstimate.mockReturnValue(
        of(publicEstimate({ notApprovedOn: '2026-12-02', customerComment: 'Skip the hedge.' })),
      );

      await open();

      const whole = text(root());
      expect(whole).toContain('Estimate E-0001');
      expect(whole).not.toContain('You approved');
      expect(answerButtons()).toEqual([]);
    });
  });

  describe('not found', () => {
    it('404: only "This link has expired."', async () => {
      getPublicEstimate.mockReturnValue(throwError(() => NOT_FOUND));

      await open();

      expect(text(root())).toBe(EXPIRED);
      expect(root().querySelector('app-estimate-sheet')).toBeNull();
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
      expect(root().querySelector('app-estimate-sheet')).toBeNull();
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
        expect(root().querySelector('app-estimate-sheet')).toBeNull();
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
      expect(root().querySelector('app-estimate-sheet')).toBeNull();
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
