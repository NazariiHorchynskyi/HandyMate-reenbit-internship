import { provideLocationMocks } from '@angular/common/testing';
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, RouterOutlet, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import {
  ApiFieldErrorCode,
  ApiProblemDetailsCode,
  EstimateResponse,
  EstimateStatus,
  SwaggerException,
} from '../../../api/generated/api-client';
import { CurrentUserService } from '../../../auth/current-user.service';
import { AppHistoryService } from '../../../layout/provider-shell/app-history.service';
import { ScreenHeader } from '../../../layout/provider-shell/screen-header/screen-header';
import { ScreenHeaderService } from '../../../layout/provider-shell/screen-header/screen-header.service';
import { APP_HISTORY } from '../../../shared/history/app-history';
import { SCREEN_HEADER } from '../../../shared/screen-header/screen-header';
import { ClipboardService } from '../../../shared/clipboard/clipboard.service';
import { CatalogItemService } from '../../../shared/items/catalog-item.service';
import { ToastOutlet } from '../../../shared/ui/toast/toast-outlet';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { DocumentDraftService } from '../../../shared/documents/document-draft.service';
import { EstimateService } from '../estimate.service';
import { ESTIMATES_ROUTES } from '../estimates.routes';
import {
  JOB_ID,
  JOB_TITLE,
  ME,
  OtherScreen,
  companyProfile,
  controlsNamed,
  headerBack,
  headerTitle,
  inOrder,
  isInactive,
  savedEstimate,
  text,
} from '../estimates.testing';

/*
 * The Estimate screen with the link (Design Note 4.6-T2 tests, section 4.1; layouts `layouts/estimate-screen/`) at
 * `/jobs/job-1/estimates/e-1`, with the real screen header and the real toast outlet, as the shell has them. The
 * server is stubbed at `EstimateService` (`get`, `generateLink`), the clipboard at `ClipboardService`, the Provider's
 * time zone (America/Chicago) at `CurrentUserService`. Found by role, accessible name and visible text only.
 *
 * Red by design until the build (4.6-T2, step 3).
 */

const ESTIMATE_URL = `/jobs/${JOB_ID}/estimates/e-1`;
const LINK = 'https://app.example.com/e/q7Lm2Xv9TzR4kWb8Nc1PdA';
/** 11/27/2026 12:30 in Chicago. */
const EXPIRES_AT = '2026-11-27T18:30:00Z';
const WORKS_UNTIL = 'The link works until 11/27/2026.';
const HINT = 'Press and hold the link to copy it.';
const SAVE_ERROR = "Couldn't save. Check your signal and try again.";
const TAB = { label: 'Jobs', icon: 'jobs', order: 2 };
const FOOTER_BUTTONS = ['Generate link', 'Copy link', 'Revise'];

/** The made-up Estimate of the layouts: the Customer is a person, "Dana Pryor". */
function estimate(more: Partial<EstimateResponse> = {}): EstimateResponse {
  return {
    ...savedEstimate(),
    customerName: 'Dana Pryor',
    createdOn: '2026-11-20',
    ...more,
  };
}

function linked(more: Partial<EstimateResponse> = {}): EstimateResponse {
  return estimate({ link: LINK, linkExpiresAt: EXPIRES_AT, ...more });
}

function offline(): unknown {
  return new SwaggerException('x', 0, '', {}, null);
}

/** The shell's parts the screen needs: the header, the routed screen and the toast outlet. */
@Component({
  selector: 'app-link-host',
  imports: [RouterOutlet, ScreenHeader, ToastOutlet],
  providers: [
    AppHistoryService,
    { provide: APP_HISTORY, useExisting: AppHistoryService },
    { provide: SCREEN_HEADER, useExisting: ScreenHeaderService },
    DocumentDraftService,
    ToastService,
  ],
  template: '<app-screen-header /><router-outlet /><app-toast-outlet />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class LinkHost {}

describe('EstimatePage with the link', () => {
  let harness: RouterTestingHarness;
  let get: ReturnType<typeof vi.fn<(id: string) => Observable<EstimateResponse>>>;
  let generateLink: ReturnType<typeof vi.fn<(id: string) => Observable<EstimateResponse>>>;
  let copy: ReturnType<typeof vi.fn<(text: string) => Promise<boolean>>>;

  beforeEach(async () => {
    get = vi.fn(() => of(estimate()));
    generateLink = vi.fn(() => of(linked()));
    copy = vi.fn(() => Promise.resolve(true));
    TestBed.configureTestingModule({
      providers: [
        provideLocationMocks(),
        provideRouter([
          {
            path: '',
            component: LinkHost,
            children: [
              { path: 'jobs/:jobId/estimates', data: { tab: TAB }, children: ESTIMATES_ROUTES },
              { path: 'jobs/:id', title: 'Job', component: OtherScreen },
              { path: 'estimates', title: 'Estimates', component: OtherScreen },
            ],
          },
        ]),
        {
          provide: EstimateService,
          useValue: { get, generateLink, profile: vi.fn(() => of(companyProfile())) },
        },
        {
          provide: CatalogItemService,
          useValue: { list: vi.fn(() => of([])), create: vi.fn(), update: vi.fn(), get: vi.fn() },
        },
        { provide: ClipboardService, useValue: { copy } },
        {
          provide: CurrentUserService,
          useValue: {
            user: signal(ME).asReadonly(),
            loaded: signal(true).asReadonly(),
            timeZoneId: signal(ME.timeZoneId).asReadonly(),
            reload: vi.fn(() => Promise.resolve()),
          },
        },
      ],
    });
    TestBed.inject(Router).setUpLocationChangeListener();
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function root(): HTMLElement {
    return harness.routeNativeElement!;
  }

  function whole(): string {
    return text(root());
  }

  async function settle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      harness.detectChanges();
      await harness.fixture.whenStable();
    }
  }

  async function open(answer?: EstimateResponse, state?: Record<string, unknown>): Promise<void> {
    if (answer) {
      get.mockReturnValue(of(answer));
    }
    if (state) {
      await harness.navigateByUrl('/estimates');
      await TestBed.inject(Router).navigateByUrl(ESTIMATE_URL, { state });
    } else {
      await harness.navigateByUrl(ESTIMATE_URL);
    }
    await settle();
  }

  function button(name: string): HTMLElement | null {
    return controlsNamed(root(), name)[0] ?? null;
  }

  async function tap(name: string): Promise<void> {
    const control = button(name);
    expect(control, name).toBeTruthy();
    control!.click();
    await settle();
  }

  function headerAction(word: string): HTMLElement | null {
    return (
      [...root().querySelectorAll<HTMLElement>('app-screen-header button')].find(
        (candidate) => text(candidate) === word,
      ) ?? null
    );
  }

  function chip(): HTMLElement | null {
    return root().querySelector<HTMLElement>('app-status-chip');
  }

  function toastText(): string {
    const outlet = root().querySelector('app-toast-outlet');
    return outlet ? text(outlet) : '';
  }

  function expectNoFooterButton(): void {
    for (const name of FOOTER_BUTTONS) {
      expect(button(name), name).toBeNull();
    }
  }

  describe('the page', () => {
    it('shows the status chip above the sheet, not inside it, then the sheet top to bottom, and no Preview', async () => {
      await open();

      const sheet = root().querySelector('app-document-sheet');
      expect(sheet).not.toBeNull();
      expect(chip(), 'the status chip').not.toBeNull();
      expect(text(chip()!)).toBe('Pending');
      expect(sheet!.querySelector('app-status-chip'), 'no chip inside the sheet').toBeNull();
      expect(
        chip()!.compareDocumentPosition(sheet!) & Node.DOCUMENT_POSITION_FOLLOWING,
        'the chip comes before the sheet',
      ).toBeTruthy();
      const order = [
        'Pending',
        'Green Lawn Care',
        'Estimate E-0001',
        'Created 11/20/2026',
        JOB_TITLE,
        'For',
        'Dana Pryor',
        'Items',
        'Lawn mowing and edging',
        '$65.00 × 1',
        'Not taxable',
        'Mulch, 2 cubic yards',
        'Taxable',
        'Subtotal',
        'Sales tax (8.25%)',
        'Total',
      ];
      expect(
        inOrder(whole(), order),
        `in this order: ${order.join(' | ')}\nshown: ${whole()}`,
      ).toBe(true);
      expect(whole()).not.toContain('Preview');
      expect(button('Preview')).toBeNull();
    });

    it('opened from the Estimates list shows "‹ Estimates" and "Estimate E-0001", and "‹ Estimates" opens the list', async () => {
      await open(undefined, { returnTarget: { label: 'Estimates', url: '/estimates' } });

      expect(headerTitle(root())).toBe('Estimate E-0001');
      expect(headerBack(root(), 'Job')).toBeNull();
      const back = headerBack(root(), 'Estimates');
      expect(back, '‹ Estimates').not.toBeNull();

      back!.click();
      await settle();

      expect(TestBed.inject(Router).url).toBe('/estimates');
    });
  });

  describe('Pending', () => {
    it('with no link shows Generate link in the sticky footer, and no Copy link or "works until"', async () => {
      await open();

      const generate = button('Generate link');
      expect(generate, 'Generate link').not.toBeNull();
      expect(generate!.closest('app-sticky-action-bar'), 'in the sticky footer').not.toBeNull();
      expect(button('Copy link')).toBeNull();
      expect(whole()).not.toContain('works until');
    });

    it('with an expired link (link null) looks exactly like no link: Generate link, no extra text', async () => {
      await open(estimate({ link: undefined, linkExpiresAt: '2026-11-20T18:30:00Z' }));

      expect(button('Generate link')).not.toBeNull();
      expect(button('Copy link')).toBeNull();
      expect(whole()).not.toContain('works until');
      expect(whole()).not.toMatch(/expired/i);
    });

    it('Generate link sends the POST once, cannot be tapped twice while it runs, then shows "works until" and Copy link', async () => {
      const answer = new Subject<EstimateResponse>();
      generateLink.mockReturnValue(answer);
      await open();

      await tap('Generate link');

      expect(generateLink).toHaveBeenCalledExactlyOnceWith('e-1');
      const busy = button('Generate link');
      expect(busy, 'Generate link while it runs').not.toBeNull();
      expect(isInactive(busy!)).toBe(true);

      busy!.click();
      await settle();
      expect(generateLink).toHaveBeenCalledOnce();

      answer.next(linked());
      answer.complete();
      await settle();

      expect(whole()).toContain(WORKS_UNTIL);
      expect(button('Copy link')).not.toBeNull();
      expect(button('Generate link')).toBeNull();
      expect(get).toHaveBeenCalledOnce();
    });

    it('with a working link shows "The link works until 11/27/2026." and Copy link, and no Generate link', async () => {
      await open(linked());

      expect(whole()).toContain(WORKS_UNTIL);
      const copyLink = button('Copy link');
      expect(copyLink).not.toBeNull();
      expect(copyLink!.closest('app-sticky-action-bar'), 'in the sticky footer').not.toBeNull();
      expect(button('Generate link')).toBeNull();
    });

    it('shows the "works until" day in the Provider\'s time zone, also just after midnight UTC', async () => {
      // 03:30 UTC on 11/28 is 21:30 on 11/27 in Chicago.
      await open(linked({ linkExpiresAt: '2026-11-28T03:30:00Z' }));

      expect(whole()).toContain(WORKS_UNTIL);
      expect(whole()).not.toContain('11/28/2026');
    });
  });

  describe('Copy link', () => {
    it('writes the full link to the clipboard and shows "Link copied." with the check for 6 seconds, sending nothing', async () => {
      await open(linked());
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

      const copyLink = button('Copy link');
      expect(copyLink, 'Copy link').not.toBeNull();
      copyLink!.click();
      for (let i = 0; i < 3; i++) {
        harness.detectChanges();
        await vi.advanceTimersByTimeAsync(0);
      }

      expect(copy).toHaveBeenCalledExactlyOnceWith(LINK);
      expect(toastText()).toBe('Link copied.');
      expect(root().querySelector('app-toast-outlet .icon'), 'the green check').not.toBeNull();

      await vi.advanceTimersByTimeAsync(5_999);
      harness.detectChanges();
      expect(toastText()).toBe('Link copied.');

      await vi.advanceTimersByTimeAsync(1);
      harness.detectChanges();
      expect(toastText()).toBe('');

      // Nothing is sent to the Customer: no call besides the first read.
      expect(generateLink).not.toHaveBeenCalled();
      expect(get).toHaveBeenCalledOnce();
      expect(whole()).not.toContain(HINT);
    });

    it('when the clipboard is refused shows no toast, but the hint and the whole link in a read-only field, and keeps Copy link', async () => {
      copy.mockResolvedValue(false);
      await open(linked());

      expect(whole()).not.toContain(HINT);
      expect(root().querySelector('input, textarea'), 'no field before a failed copy').toBeNull();

      await tap('Copy link');

      expect(copy).toHaveBeenCalledExactlyOnceWith(LINK);
      expect(toastText()).toBe('');
      expect(whole()).toContain(HINT);
      const field = root().querySelector<HTMLInputElement | HTMLTextAreaElement>('input, textarea');
      expect(field, 'the field with the link').not.toBeNull();
      expect(field!.value).toBe(LINK);
      expect(field!.readOnly).toBe(true);
      expect(
        field!.compareDocumentPosition(
          [...root().querySelectorAll('*')].find(
            (element) => element.children.length === 0 && text(element) === HINT,
          )!,
        ) & Node.DOCUMENT_POSITION_PRECEDING,
        'the hint is above the field',
      ).toBeTruthy();
      expect(button('Copy link')).not.toBeNull();
      expect(generateLink).not.toHaveBeenCalled();
    });
  });

  describe('other statuses', () => {
    it('Approved shows "Approved 11/21/2026" under Total, no footer button and no Edit', async () => {
      await open(estimate({ status: EstimateStatus.Approved, approvedOn: '2026-11-21' }));

      expect(chip() && text(chip()!)).toBe('Approved');
      expect(whole()).toMatch(/Total\s*\$282\.43\s*Approved\s*11\/21\/2026/);
      expect(whole()).not.toContain('Approved on');
      expectNoFooterButton();
      expect(headerAction('Edit')).toBeNull();
    });

    it('Rejected shows the chip "Rejected", "Dana asked:" and the comment above the sheet, and Revise at the bottom', async () => {
      await open(
        estimate({ status: EstimateStatus.NotApproved, customerComment: 'Can you do $250?' }),
      );

      expect(chip() && text(chip()!)).toBe('Rejected');
      expect(chip()!.classList).toContain('chip-warning');
      expect(whole()).not.toContain('Not approved');
      const order = ['Rejected', 'Dana asked:', '"Can you do $250?"', 'Green Lawn Care', 'Total'];
      expect(
        inOrder(whole(), order),
        `in this order: ${order.join(' | ')}\nshown: ${whole()}`,
      ).toBe(true);
      expect(whole()).not.toContain('Dana Pryor asked:');
      const revise = button('Revise');
      expect(revise, 'Revise').not.toBeNull();
      expect(revise!.closest('app-sticky-action-bar'), 'at the bottom').not.toBeNull();
      expect(button('Generate link')).toBeNull();
      expect(button('Copy link')).toBeNull();
      expect(headerAction('Edit')).toBeNull();
    });

    it('Revise opens the revise form as a new entry, with the return target, and sends nothing', async () => {
      await open(
        estimate({ status: EstimateStatus.NotApproved, customerComment: 'Can you do $250?' }),
        { returnTarget: { label: 'Estimates', url: '/estimates' } },
      );
      const router = TestBed.inject(Router);
      const navigate = vi.spyOn(router, 'navigateByUrl');
      const toast = vi.spyOn(ToastService.prototype, 'show');

      await tap('Revise');

      expect(router.url).toBe(`${ESTIMATE_URL}/revise`);
      expect(navigate).toHaveBeenCalledWith(`${ESTIMATE_URL}/revise`, {
        state: { returnTarget: { label: 'Estimates', url: '/estimates' } },
      });
      expect(toast).not.toHaveBeenCalled();
      expect(generateLink).not.toHaveBeenCalled();
      toast.mockRestore();
    });

    it('Canceled shows the red chip "Canceled" above the sheet, no footer button and no Edit', async () => {
      await open(estimate({ status: EstimateStatus.Canceled }));

      expect(chip() && text(chip()!)).toBe('Canceled');
      expect(chip()!.classList).toContain('chip-danger');
      expect(chip()!.closest('app-document-sheet'), 'the chip is above the sheet').toBeNull();
      expectNoFooterButton();
      expect(headerAction('Edit')).toBeNull();
    });
  });

  describe('failures of Generate link', () => {
    it('with no signal shows the save-failure banner with Try again, which sends it again', async () => {
      generateLink.mockReturnValueOnce(throwError(offline));
      await open();

      await tap('Generate link');

      expect(whole()).toContain(SAVE_ERROR);
      const banner = root().querySelector('app-banner');
      expect(banner, 'the banner').not.toBeNull();
      expect(text(banner!)).toContain(SAVE_ERROR);
      expect(controlsNamed(banner!, 'Try again')).toHaveLength(1);

      controlsNamed(banner!, 'Try again')[0].click();
      await settle();

      expect(generateLink).toHaveBeenCalledTimes(2);
      expect(whole()).not.toContain(SAVE_ERROR);
      expect(whole()).toContain(WORKS_UNTIL);
    });

    it.each([
      [
        '400 estimate.not_draft',
        {
          type: 't',
          title: 'x',
          status: 400,
          code: ApiProblemDetailsCode.Validation_failed,
          errors: [{ field: 'id', code: ApiFieldErrorCode.Estimate_not_draft }],
        },
      ],
      [
        '409 resource.changed_elsewhere',
        {
          type: 't',
          title: 'x',
          status: 409,
          code: ApiProblemDetailsCode.Resource_changed_elsewhere,
        },
      ],
    ])(
      'on %s reads the Estimate again and shows it as it is now, with no banner',
      async (_, problem) => {
        generateLink.mockReturnValue(throwError(() => problem));
        await open();
        get.mockReturnValue(
          of(estimate({ status: EstimateStatus.Approved, approvedOn: '2026-11-21' })),
        );

        await tap('Generate link');

        expect(get).toHaveBeenCalledTimes(2);
        expect(chip() && text(chip()!)).toBe('Approved');
        expect(root().querySelector('app-banner')).toBeNull();
        expectNoFooterButton();
      },
    );
  });
});
