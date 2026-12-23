import { provideLocationMocks } from '@angular/common/testing';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { ActivatedRouteSnapshot, Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import {
  ApiProblemDetailsCode,
  EstimateResponse,
  EstimateStatus,
  SwaggerException,
} from '../../../api/generated/api-client';
import { ScreenHeaderService } from '../../../layout/provider-shell/screen-header/screen-header.service';
import { ClipboardService } from '../../../shared/clipboard/clipboard.service';
import { EstimateService } from '../estimate.service';
import { ESTIMATES_ROUTES } from '../estimates.routes';
import {
  EstimatesHost,
  JOB_ID,
  JOB_TITLE,
  NO_COMPANY,
  NO_COMPANY_HINT,
  OtherScreen,
  TAX_LINE,
  controlsNamed,
  headerBack,
  headerTitle,
  inOrder,
  isInactive,
  savedEstimate,
  sheetStart,
  text,
} from '../estimates.testing';

/*
 * The saved, read-only Estimate (Design Note 4.1-T2 tests, section 4.1; layout `estimate_saved`) at
 * `/jobs/job-1/estimates/e-1`, opened directly, with the real screen header. The server is stubbed at
 * `EstimateService.get`; the Job screen is a placeholder. Found by role, accessible name and visible text only.
 *
 * Red by design until the build (4.1-T2, step 3).
 */

const EDIT_URL = `/jobs/${JOB_ID}/estimates/e-1/edit`;
const LOAD_ERROR = "Couldn't load. Check your signal and try again.";
const INVOICED_LINE = 'To change this estimate, delete the invoice first.';
const TAB = { label: 'Jobs', icon: 'jobs', order: 2 };

/** A button of the header by its visible word. */
function headerAction(scope: ParentNode, word: string): HTMLElement | null {
  return (
    [...scope.querySelectorAll<HTMLElement>('app-screen-header button')].find(
      (candidate) => text(candidate) === word,
    ) ?? null
  );
}

describe('EstimatePage', () => {
  let harness: RouterTestingHarness;
  let get: ReturnType<typeof vi.fn<(id: string) => Observable<EstimateResponse>>>;
  let generateLink: ReturnType<typeof vi.fn<(id: string) => Observable<EstimateResponse>>>;
  let copy: ReturnType<typeof vi.fn<(text: string) => Promise<boolean>>>;

  beforeEach(async () => {
    get = vi.fn((id: string) => of(savedEstimate(id)));
    generateLink = vi.fn((id: string) => of(savedEstimate(id)));
    copy = vi.fn(() => Promise.resolve(true));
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
        { provide: ClipboardService, useValue: { copy } },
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

  async function open(): Promise<void> {
    await harness.navigateByUrl(`/jobs/${JOB_ID}/estimates/e-1`);
    await settle();
  }

  async function tap(control: HTMLElement | null | undefined, name: string): Promise<void> {
    expect(control, name).toBeTruthy();
    control!.click();
    await settle();
  }

  function routeData(): Record<string, unknown> {
    let route: ActivatedRouteSnapshot = TestBed.inject(Router).routerState.snapshot.root;
    while (route.firstChild) {
      route = route.firstChild;
    }
    return route.data;
  }

  // Changed in 4.6-T2 (Design Note 4.6-T2 tests, section 4.5): the header title is "Estimate E-0001".
  it('reads the Estimate once, shows "‹ Job" and "Estimate E-0001" with the tab bar, and "‹ Job" opens the Job', async () => {
    await open();

    expect(get).toHaveBeenCalledOnce();
    expect(get).toHaveBeenCalledWith('e-1');
    expect(headerTitle(root())).toBe('Estimate E-0001');
    expect(TestBed.inject(Title).getTitle()).toBe('Estimate');
    expect(routeData()['fullScreen']).toBeFalsy();

    await tap(headerBack(root(), 'Job'), '‹ Job');

    expect(TestBed.inject(Router).url).toBe(`/jobs/${JOB_ID}`);
  });

  it('shows each row as its unit price × its quantity, so the rows add up to the Subtotal', async () => {
    await open();

    const rows = [...root().querySelectorAll('app-document-line')].map((row) => text(row));
    expect(rows).toHaveLength(3);
    expect(rows[0]).toContain('$65.00 × 1');
    expect(rows[1]).toContain('$120.00 × 1');
    expect(rows[2]).toContain('$90.00 × 1');
  });

  it('shows the number, Pending, the Created date, the company, the Job title, the For card, the items and the totals', async () => {
    await open();

    const whole = text(root());
    // The status chip comes first, just above the sheet (the BA mockup; Design Note 4.6-T2 tests, section 4.5).
    const order = [
      'Pending',
      'Green Lawn Care',
      '(555) 014-2290',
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
      'Mulch, 2 cubic yards',
      'Subtotal',
      'Total',
    ];
    expect(inOrder(whole, order), `in this order: ${order.join(' | ')}\nshown: ${whole}`).toBe(
      true,
    );
    // Changed in 4.3-T2 (Design Note 4.3-T2 tests, section 4.4): the stored values in the shared block.
    expect(whole).toMatch(/Subtotal\s*\$275\.00/);
    expect(whole).toMatch(/Sales tax \(8\.25%\)\s*\$7\.43/);
    expect(whole).toMatch(/Total\s*\$282\.43/);
    expect(whole).not.toContain('Number and date after Save');
  });

  // Added in BUG-065 (Design Note BUG-065): no Document header until the Company profile is saved.
  it('with no business name and no logo starts the sheet with "Estimate E-0001": no header and no hint', async () => {
    get.mockImplementation((id: string) => of({ ...savedEstimate(id), company: NO_COMPANY }));
    await open();

    expect(text(sheetStart(root())!)).toBe('Estimate E-0001');
    expect(text(root())).not.toContain(NO_COMPANY_HINT);
  });

  it('shows the totals the server stored as they are, not worked out again from the items', async () => {
    get.mockImplementation((id: string) => of({ ...savedEstimate(id), tax: 7.42, total: 282.42 }));

    await open();

    const whole = text(root());
    expect(whole).toMatch(/Sales tax \(8\.25%\)\s*\$7\.42/);
    expect(whole).toMatch(/Total\s*\$282\.42/);
    expect(whole).not.toContain('$7.43');
    expect(whole).not.toContain('$282.43');
  });

  it('shows Subtotal and Total with no tax line for a saved Estimate with no tax', async () => {
    get.mockImplementation((id: string) =>
      of({
        ...savedEstimate(id),
        taxName: undefined,
        taxRate: undefined,
        tax: undefined,
        total: 275,
      }),
    );

    await open();

    const whole = text(root());
    expect(whole).toMatch(/Subtotal\s*\$275\.00/);
    expect(whole).toMatch(/Total\s*\$275\.00/);
    expect(whole).not.toMatch(TAX_LINE);
  });

  it('is read-only: no Cancel, Save or Choose items, no text box and no empty rows', async () => {
    await open();

    expect(text(root())).toContain('Estimate E-0001');
    for (const name of ['Cancel', 'Save', 'Choose items']) {
      expect(controlsNamed(root(), name), name).toHaveLength(0);
    }
    expect(root().querySelectorAll('input, textarea, select, [role="textbox"]')).toHaveLength(0);
    expect(root().querySelectorAll('.empty-row')).toHaveLength(0);
  });

  it('a Draft (Pending) has Edit on the right of the header, which opens the edit form as a new entry with the return target', async () => {
    await open();
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigateByUrl');
    expect(text(root())).not.toContain(INVOICED_LINE);

    await tap(headerAction(root(), 'Edit'), 'Edit');

    expect(navigate).toHaveBeenCalledWith(EDIT_URL, {
      state: { returnTarget: { label: 'Job', url: `/jobs/${JOB_ID}` } },
    });
  });

  it('forwards a return target other than the Job unchanged to the edit form', async () => {
    const target = { label: 'Estimates', url: '/estimates' };
    await TestBed.inject(Router).navigateByUrl(`/jobs/${JOB_ID}/estimates/e-1`, {
      state: { returnTarget: target },
    });
    await settle();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl');

    await tap(headerAction(root(), 'Edit'), 'Edit');

    expect(navigate).toHaveBeenCalledWith(EDIT_URL, { state: { returnTarget: target } });
  });

  it.each([EstimateStatus.Approved, EstimateStatus.NotApproved, EstimateStatus.Canceled])(
    'a %s Estimate has no Edit',
    async (status) => {
      get.mockReturnValue(of({ ...savedEstimate(), status }));

      await open();

      expect(headerAction(root(), 'Edit')).toBeNull();
    },
  );

  // Story 5.4 (Design Note 5.4-T1): while the Job has an Invoice the Estimate can't be changed.
  it.each([
    [EstimateStatus.Draft, 'Pending', 'Edit'],
    [EstimateStatus.NotApproved, 'Rejected', 'Revise'],
  ])(
    'a %s (%s) Estimate whose Job has an Invoice shows the line under the status chip and has no %s, but keeps its link controls',
    async (status, word, hidden) => {
      get.mockReturnValue(of({ ...savedEstimate(), status, hasInvoice: true }));

      await open();

      const whole = text(root());
      expect(
        inOrder(whole, ['Estimate E-0001', word, INVOICED_LINE]),
        `in this order: Estimate E-0001 | ${word} | ${INVOICED_LINE}\nshown: ${whole}`,
      ).toBe(true);
      const line = root().querySelector('app-lock-line')!;
      expect(text(line)).toBe(INVOICED_LINE);
      expect(
        getComputedStyle(line).getPropertyValue('margin-block-end'),
        'the gap over the sheet',
      ).toBe('var(--spacing-3)');
      expect(headerAction(root(), 'Edit'), 'Edit').toBeNull();
      expect(controlsNamed(root(), hidden), hidden).toHaveLength(0);
      if (status === EstimateStatus.Draft) {
        expect(controlsNamed(root(), 'Generate link')).toHaveLength(1);
      }
    },
  );

  it.each([EstimateStatus.Approved, EstimateStatus.Canceled])(
    'an %s Estimate whose Job has an Invoice shows no line about the invoice',
    async (status) => {
      get.mockReturnValue(of({ ...savedEstimate(), status, hasInvoice: true }));

      await open();

      expect(text(root())).toContain('Estimate E-0001');
      expect(text(root())).not.toContain(INVOICED_LINE);
    },
  );

  it('an Estimate with a status the client does not know opens with a neutral "Status unavailable" chip and no footer action', async () => {
    get.mockReturnValue(of({ ...savedEstimate(), status: 'Sent' as EstimateStatus }));

    await open();

    const chip = root().querySelector('app-status-chip');
    expect(chip && text(chip)).toBe('Status unavailable');
    expect(chip?.classList).toContain('chip-neutral');
    expect(text(root())).toContain('Estimate E-0001');
    expect(headerAction(root(), 'Edit')).toBeNull();
    // The footer's four possible controls: none shows for a status the client does not know.
    for (const name of ['Generate link', 'Copy link', 'Revise']) {
      expect(controlsNamed(root(), name), name).toHaveLength(0);
    }
  });

  it('when the Estimate cannot be read shows "Couldn\'t load…" with Try again, which reads it again', async () => {
    get.mockReturnValueOnce(throwError(() => new SwaggerException('x', 0, '', {}, null)));

    await open();

    expect(text(root())).toContain(LOAD_ERROR);
    expect(text(root())).not.toContain('Estimate E-0001');

    await tap(controlsNamed(root(), 'Try again')[0], 'Try again');

    expect(get).toHaveBeenCalledTimes(2);
    expect(text(root())).toContain('Estimate E-0001');
  });

  // Added in the 4.6-T2 build (Design Note 4.6-T2 build, decisions 2 and 3).
  it('when Generate link answers 404 (the Estimate is gone) reads the Estimate again, with no save banner', async () => {
    generateLink.mockReturnValue(
      throwError(() => ({
        type: 't',
        title: 'x',
        status: 404,
        code: ApiProblemDetailsCode.Resource_not_found,
      })),
    );
    await open();
    get.mockReturnValue(throwError(() => new SwaggerException('x', 404, '', {}, null)));

    await tap(controlsNamed(root(), 'Generate link')[0], 'Generate link');

    expect(generateLink).toHaveBeenCalledOnce();
    expect(get).toHaveBeenCalledTimes(2);
    expect(text(root())).not.toContain("Couldn't save");
  });

  it('keeps the link field after a refused copy when a later copy succeeds', async () => {
    const link = 'https://app.example.com/e/q7Lm2Xv9TzR4kWb8Nc1PdA';
    get.mockReturnValue(of({ ...savedEstimate(), link, linkExpiresAt: '2026-11-27T18:30:00Z' }));
    copy.mockResolvedValueOnce(false);
    await open();

    await tap(controlsNamed(root(), 'Copy link')[0], 'Copy link');
    expect(root().querySelector<HTMLTextAreaElement>('textarea')?.value).toBe(link);

    await tap(controlsNamed(root(), 'Copy link')[0], 'Copy link');

    expect(copy).toHaveBeenCalledTimes(2);
    expect(root().querySelector<HTMLTextAreaElement>('textarea')?.value).toBe(link);
    expect(text(root())).toContain('Press and hold the link to copy it.');
  });

  // Added in the 4.6-T2 build (Design Note 4.6-T2 build, decision 5).
  it('puts "‹ Estimates" on a row of its own when opened from the Estimates list, and not "‹ Job" from the Job', async () => {
    await harness.navigateByUrl(`/jobs/${JOB_ID}`);
    await TestBed.inject(Router).navigateByUrl(`/jobs/${JOB_ID}/estimates/e-1`, {
      state: { returnTarget: { label: 'Estimates', url: '/estimates' } },
    });
    await settle();

    expect(headerBack(root(), 'Estimates')).not.toBeNull();
    expect(root().querySelector('app-screen-header .bar.stacked')).not.toBeNull();

    await harness.navigateByUrl(`/jobs/${JOB_ID}`);
    await settle();
    await open();

    expect(headerBack(root(), 'Job')).not.toBeNull();
    expect(root().querySelector('app-screen-header .bar.stacked')).toBeNull();
  });

  // Added in 4.13-T2 (Design Note 4.13-T2, section 4.3 item 7; layout `estimate_from_list_360`).
  it('asks the tab bar for More when opened from Estimates & Invoices, for nothing from the Job, and forgets it when left', async () => {
    const header = TestBed.inject(ScreenHeaderService);
    await harness.navigateByUrl(`/jobs/${JOB_ID}`);
    await TestBed.inject(Router).navigateByUrl(`/jobs/${JOB_ID}/estimates/e-1`, {
      state: { returnTarget: { label: 'Estimates', url: '/more/estimates-and-invoices?q=duct' } },
    });
    await settle();

    expect(header.activeTab()).toBe('more');

    await harness.navigateByUrl(`/jobs/${JOB_ID}`);
    await settle();

    expect(header.activeTab()).toBeNull();

    await open();

    expect(header.activeTab()).toBeNull();
  });

  // Added in the 4.6-T2 build (Design Note 4.6-T2 build, decision 2).
  it('moves the focus to the save banner when Generate link fails with no signal', async () => {
    generateLink.mockReturnValue(throwError(() => new SwaggerException('x', 0, '', {}, null)));
    await open();

    await tap(controlsNamed(root(), 'Generate link')[0], 'Generate link');

    const banner = root().querySelector('app-banner');
    expect(banner, 'the banner').not.toBeNull();
    expect(banner === document.activeElement || banner!.contains(document.activeElement)).toBe(
      true,
    );
  });

  // Added in the 4.6-T2 build (Design Note 4.6-T2 build, B1).
  it('after a 404 on Generate link shows the load error, with no Generate link or Copy link left', async () => {
    generateLink.mockReturnValue(
      throwError(() => ({
        type: 't',
        title: 'x',
        status: 404,
        code: ApiProblemDetailsCode.Resource_not_found,
      })),
    );
    await open();
    get.mockReturnValue(throwError(() => new SwaggerException('x', 404, '', {}, null)));

    await tap(controlsNamed(root(), 'Generate link')[0], 'Generate link');

    expect(text(root())).toContain(LOAD_ERROR);
    expect(controlsNamed(root(), 'Generate link')).toHaveLength(0);
    expect(controlsNamed(root(), 'Copy link')).toHaveLength(0);
  });

  it('shows no quoted comment on a Rejected Estimate without a comment', async () => {
    get.mockReturnValue(
      of({ ...savedEstimate(), status: EstimateStatus.NotApproved, customerComment: undefined }),
    );
    await open();

    expect(text(root())).toContain('Rejected');
    expect(text(root())).not.toContain('asked:');
    expect(root().querySelector('app-document-comment')).toBeNull();
  });

  it('keeps Generate link inactive after a 409 until the Estimate is read again', async () => {
    generateLink.mockReturnValue(
      throwError(() => ({
        type: 't',
        title: 'x',
        status: 409,
        code: ApiProblemDetailsCode.Resource_changed_elsewhere,
      })),
    );
    await open();
    const reread = new Subject<EstimateResponse>();
    get.mockReturnValue(reread);

    // Not `settle`: it would wait for the read that is held open.
    controlsNamed(root(), 'Generate link')[0].click();
    for (let i = 0; i < 3; i++) {
      await Promise.resolve();
      harness.detectChanges();
    }

    expect(get).toHaveBeenCalledTimes(2);
    const generate = controlsNamed(root(), 'Generate link')[0];
    expect(generate, 'Generate link while the Estimate is read again').toBeTruthy();
    expect(isInactive(generate)).toBe(true);

    reread.next(savedEstimate());
    reread.complete();
    await settle();

    expect(isInactive(controlsNamed(root(), 'Generate link')[0])).toBe(false);
    expect(generateLink).toHaveBeenCalledOnce();
  });

  it('after a refused copy puts the focus on the link field with the whole link selected', async () => {
    const link = 'https://app.example.com/e/q7Lm2Xv9TzR4kWb8Nc1PdA';
    get.mockReturnValue(of({ ...savedEstimate(), link, linkExpiresAt: '2026-11-27T18:30:00Z' }));
    copy.mockResolvedValue(false);
    await open();

    await tap(controlsNamed(root(), 'Copy link')[0], 'Copy link');

    const field = root().querySelector<HTMLTextAreaElement>('textarea');
    expect(field, 'the link field').not.toBeNull();
    expect(document.activeElement).toBe(field);
    expect([field!.selectionStart, field!.selectionEnd]).toEqual([0, link.length]);
  });

  // Added in the QA fixes of the 4.6-T2 build (R3): at 200% text the sticky bar was taller than the screen.
  it('after a refused copy shows the hint and the link field under the sheet, outside the sticky bar, with the focus on the field', async () => {
    const link = 'https://app.example.com/e/q7Lm2Xv9TzR4kWb8Nc1PdA';
    get.mockReturnValue(of({ ...savedEstimate(), link, linkExpiresAt: '2026-11-27T18:30:00Z' }));
    copy.mockResolvedValue(false);
    await open();

    await tap(controlsNamed(root(), 'Copy link')[0], 'Copy link');

    const field = root().querySelector<HTMLTextAreaElement>('textarea');
    const hint = [...root().querySelectorAll('p')].find(
      (element) => text(element) === 'Press and hold the link to copy it.',
    );
    expect(field, 'the link field').not.toBeNull();
    expect(hint, 'the hint').toBeDefined();
    expect(field!.closest('app-sticky-action-bar'), 'the field is not in the bar').toBeNull();
    expect(hint!.closest('app-sticky-action-bar'), 'the hint is not in the bar').toBeNull();
    const sheet = root().querySelector('app-document-sheet')!;
    expect(
      sheet.compareDocumentPosition(field!) & Node.DOCUMENT_POSITION_FOLLOWING,
      'the field is after the sheet',
    ).toBeTruthy();
    expect(document.activeElement).toBe(field);
    expect(controlsNamed(root(), 'Copy link')[0].closest('app-sticky-action-bar')).not.toBeNull();
  });

  it('after a successful Generate link puts the focus on Copy link', async () => {
    generateLink.mockReturnValue(
      of({
        ...savedEstimate(),
        link: 'https://app.example.com/e/q7Lm2Xv9TzR4kWb8Nc1PdA',
        linkExpiresAt: '2026-11-27T18:30:00Z',
      }),
    );
    await open();

    await tap(controlsNamed(root(), 'Generate link')[0], 'Generate link');

    expect(document.activeElement).toBe(controlsNamed(root(), 'Copy link')[0]);
  });
});
