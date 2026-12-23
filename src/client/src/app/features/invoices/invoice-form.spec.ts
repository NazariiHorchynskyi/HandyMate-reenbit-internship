import { Location } from '@angular/common';
import { SpyLocation, provideLocationMocks } from '@angular/common/testing';
import { WritableSignal, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By, Title } from '@angular/platform-browser';
import { ActivatedRouteSnapshot, Router, Routes, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import {
  ApiFieldErrorCode,
  ApiProblemDetailsCode,
  EstimateStatus,
  InvoiceResponse,
  InvoiceStatus,
  JobResponse,
  JobStatus,
  LineItemRequest,
  MeResponse,
  ProviderProfileResponse,
  SwaggerException,
} from '../../api/generated/api-client';
import { CurrentUserService } from '../../auth/current-user.service';
import { AppHistoryService } from '../../layout/provider-shell/app-history.service';
import { DocumentFormService } from '../../shared/documents/document-form.service';
import { DocumentSheet } from '../../shared/documents/document-sheet/document-sheet';
import { DocumentLineItem } from '../../shared/documents/document-views';
import {
  CATALOG_ITEMS,
  ITEMS,
  JOB_ID,
  JOB_TITLE,
  LINE_ITEMS,
  ME,
  NO_COMPANY,
  NO_COMPANY_HINT,
  OtherScreen,
  TAX_LINE,
  accessibleName,
  companyProfile,
  controlsNamed,
  estimateJob,
  inOrder,
  isInactive,
  savedInvoice,
  sheetStart,
  text,
} from '../../shared/documents/documents.testing';
import { APP_HISTORY } from '../../shared/history/app-history';
import { CatalogItem } from '../../shared/items/catalog-item';
import { CatalogItemService } from '../../shared/items/catalog-item.service';
import { VISIT_NOW, VisitNow } from '../../shared/time/visit-now';
import { Toast, ToastService } from '../../shared/ui/toast/toast.service';
import { JobService } from '../jobs/job.service';
import { JOBS_ROUTES } from '../jobs/jobs.routes';
import { INVOICES_ROUTES } from './invoices.routes';
import { InvoicesHost, headerBack, headerTitle } from './invoices.testing';

/*
 * The new Invoice form (Design Note 5.2-T2; layouts `layouts/invoice-form/`: `invoice_new_empty`,
 * `invoice_new_with_items`, `invoice_discard`, `invoice_save_error`, `invoice_save_refused`) at
 * `/jobs/job-1/invoices/new`, the shared document form in its Invoice mode, opened over the Job screen with the real
 * screen header, the real Invoice routes and the real Job screen behind it. The server is stubbed at
 * `DocumentFormService` and `JobService`, `/api/me` at a `CurrentUserService` stub, Tax & Time zone is a
 * placeholder. Line items come through the sheet's `items` model, or through the real Item picker. Everything is found
 * by role, accessible name and visible text; only the two decorative empty rows by the class `empty-row`.
 *
 * Red by design until the build (5.2-T2, step 3).
 */

const NOW: VisitNow = { date: '2026-12-10', time: '09:00' };
const FORM_URL = `/jobs/${JOB_ID}/invoices/new`;
const JOB_URL = `/jobs/${JOB_ID}`;
const SETTINGS_URL = '/more/tax-and-time-zone';
const SAVE_ERROR = "Couldn't save. Check your signal and try again. Nothing you typed is lost.";
const LOAD_ERROR = "Couldn't load. Check your signal and try again.";
const CHANGED_ELSEWHERE = 'This was changed on another device. Reload to see the latest.';
const POP_UP_TEXT = "This invoice has taxable items, but your tax rate isn't set up yet.";
const TAB = { label: 'Jobs', icon: 'jobs', order: 2 };

/** A new account: no tax name and the rate 0 ("not set up" in the API). */
const NO_TAX: Partial<ProviderProfileResponse> = { taxName: undefined, taxRate: 0 };

const ESTIMATE = {
  id: 'e-9',
  number: 'E-0001',
  status: EstimateStatus.Draft,
  createdOn: '2026-12-01',
  total: 275,
  version: 0,
};

const INVOICE = {
  id: 'i-9',
  number: 'I-0001',
  status: InvoiceStatus.Pending,
  createdOn: '2026-12-09',
  subtotal: 275,
  total: 275,
  version: 0,
};

type CreateInvoice = (
  jobId: string,
  items: readonly LineItemRequest[],
) => Observable<InvoiceResponse>;

function offline(): unknown {
  return new SwaggerException('x', 0, '', {}, null);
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

function refusedOnItems(code: string): unknown {
  return {
    type: 't',
    title: 'x',
    status: 400,
    code: ApiProblemDetailsCode.Validation_failed,
    errors: [{ field: 'items', code }],
  };
}

function problem(status: number, code: ApiProblemDetailsCode): unknown {
  return { type: 't', title: 'x', status, code };
}

const JOB_NOT_FOUND = 'This job no longer exists.';

describe('DocumentFormPage: the new Invoice form', () => {
  let harness: RouterTestingHarness;
  let location: SpyLocation;
  let createInvoice: ReturnType<typeof vi.fn<CreateInvoice>>;
  let createEstimate: ReturnType<typeof vi.fn>;
  let readJob: ReturnType<typeof vi.fn<(id: string) => Observable<JobResponse>>>;
  let readProfile: ReturnType<typeof vi.fn<(id: string) => Observable<ProviderProfileResponse>>>;
  let jobScreenGet: ReturnType<typeof vi.fn<(id: string) => Observable<JobResponse>>>;
  let listItems: ReturnType<typeof vi.fn<() => Observable<CatalogItem[]>>>;
  let user: WritableSignal<MeResponse | null>;

  const jobsRoutes: Routes = JOBS_ROUTES.map((route) =>
    route.path === '' ? { path: '', title: 'Jobs', component: OtherScreen } : route,
  );

  beforeEach(async () => {
    createInvoice = vi.fn();
    createEstimate = vi.fn();
    readJob = vi.fn(() => of(estimateJob()));
    readProfile = vi.fn(() => of(companyProfile()));
    jobScreenGet = vi.fn(() => of(estimateJob()));
    listItems = vi.fn(() => of([...CATALOG_ITEMS]));
    user = signal<MeResponse | null>(ME);
    TestBed.configureTestingModule({
      providers: [
        provideLocationMocks(),
        provideRouter([
          {
            path: '',
            component: InvoicesHost,
            children: [
              { path: 'jobs/:jobId/invoices', data: { tab: TAB }, children: INVOICES_ROUTES },
              { path: 'jobs', data: { tab: TAB }, children: jobsRoutes },
              { path: 'more/tax-and-time-zone', title: 'Tax & Time zone', component: OtherScreen },
            ],
          },
        ]),
        {
          provide: DocumentFormService,
          useValue: {
            create: createEstimate,
            createInvoice,
            get: vi.fn(),
            job: readJob,
            profile: readProfile,
          },
        },
        { provide: JobService, useValue: { get: jobScreenGet } },
        {
          provide: CatalogItemService,
          useValue: { list: listItems, create: vi.fn(), update: vi.fn(), get: vi.fn() },
        },
        // The Job screen asks the shell's history for `backTo`; this test has no shell.
        { provide: APP_HISTORY, useValue: { backTo: () => Promise.resolve(true) } },
        {
          provide: CurrentUserService,
          useValue: {
            user: user.asReadonly(),
            loaded: signal(true).asReadonly(),
            timeZoneId: signal(ME.timeZoneId).asReadonly(),
            reload: vi.fn(() => Promise.resolve()),
          },
        },
        { provide: VISIT_NOW, useValue: () => NOW },
      ],
    });
    location = TestBed.inject(Location) as SpyLocation;
    TestBed.inject(Router).setUpLocationChangeListener();
    harness = await RouterTestingHarness.create();
  });

  function root(): HTMLElement {
    return harness.routeNativeElement!;
  }

  function url(): string {
    return TestBed.inject(Router).url;
  }

  /** The toast of the host, which stands in for the shell and outlives the form. */
  function toast(): Toast | null {
    const host = harness.fixture.debugElement.query(By.directive(InvoicesHost));
    return host.injector.get(ToastService).toast();
  }

  /**
   * Makes the way back to the Job not happen: the step back is skipped (the same URL again), as a navigation that does
   * not end. The host (the shell's stand-in) must exist, so call it after the first navigation.
   */
  function stallWayBack() {
    const router = TestBed.inject(Router);
    return vi
      .spyOn(
        harness.fixture.debugElement
          .query(By.directive(InvoicesHost))
          .injector.get(AppHistoryService),
        'back',
      )
      .mockImplementation(() => void router.navigateByUrl(router.url));
  }

  async function settle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      harness.detectChanges();
      await harness.fixture.whenStable();
    }
  }

  /** Lets the router handle a popstate (browser Back): it reacts to it in a `setTimeout`. */
  async function settleAfterBack(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    await settle();
  }

  /** Opens the Job screen, then the form over it, as Add invoice does. */
  async function openForm(): Promise<void> {
    await harness.navigateByUrl(JOB_URL);
    await settle();
    await harness.navigateByUrl(FORM_URL);
    await settle();
  }

  /** Puts Line items on the form straight through the sheet (the picker has its own tests below). */
  async function giveItems(items: readonly DocumentLineItem[] = LINE_ITEMS): Promise<void> {
    const sheet = harness.fixture.debugElement.query(By.directive(DocumentSheet));
    expect(sheet, 'the sheet on the form').not.toBeNull();
    (sheet.componentInstance as DocumentSheet).items.set(items);
    await settle();
  }

  function button(name: string, scope: ParentNode = root()): HTMLElement | null {
    return controlsNamed(scope, name)[0] ?? null;
  }

  /** Taps `control`; a missing one fails the test on an assertion, not on a null. */
  async function tap(control: HTMLElement | null | undefined, name: string): Promise<void> {
    expect(control, name).toBeTruthy();
    control!.click();
    await settle();
  }

  function save(): HTMLElement {
    const found = button('Save');
    expect(found, 'Save').not.toBeNull();
    return found!;
  }

  function dialogNamed(name: string): HTMLElement | null {
    return (
      [...root().querySelectorAll<HTMLElement>('[role="dialog"], [role="alertdialog"]')].find(
        (candidate) => accessibleName(candidate) === name,
      ) ?? null
    );
  }

  /** The deepest active route's `data`. */
  function routeData(): Record<string, unknown> {
    let route: ActivatedRouteSnapshot = TestBed.inject(Router).routerState.snapshot.root;
    while (route.firstChild) {
      route = route.firstChild;
    }
    return route.data;
  }

  function total(label: string, amount: string): RegExp {
    return new RegExp(`${label}\\s*\\${amount}`);
  }

  describe('opening', () => {
    it('reads the Job and the profile once, with "‹ Job", the title "New invoice", no bell, on a full-screen route of kind invoice', async () => {
      await openForm();

      expect(readJob).toHaveBeenCalledOnce();
      expect(readJob).toHaveBeenCalledWith(JOB_ID);
      expect(readProfile).toHaveBeenCalledOnce();
      expect(readProfile).toHaveBeenCalledWith(ME.providerId);
      expect(url()).toBe(FORM_URL);
      expect(headerTitle(root())).toBe('New invoice');
      expect(TestBed.inject(Title).getTitle()).toBe('New invoice');
      expect(headerBack(root(), 'Job')).not.toBeNull();
      expect(controlsNamed(root(), 'Notifications')).toHaveLength(0);
      expect(routeData()['fullScreen']).toBe(true);
      expect(routeData()['kind']).toBe('invoice');
    });

    // Added in BUG-065 (Design Note BUG-065): no Document header until the Company profile is saved.
    it('with no business name and no logo shows the hint in place of the company block, then "Invoice"', async () => {
      readProfile.mockReturnValue(of(companyProfile(NO_COMPANY)));
      await openForm();

      const start = sheetStart(root());
      expect(start, 'the sheet').not.toBeNull();
      expect(text(start!)).toBe(NO_COMPANY_HINT);
      expect(text(start!.nextElementSibling as HTMLElement)).toBe('Invoice');
    });

    it('shows the sheet top to bottom as in invoice_new_empty: the company block, "Invoice", "Number and date after Save · Due on receipt", the title, For, the items, the totals, then Cancel and Save', async () => {
      await openForm();

      const whole = text(root());
      const order = [
        'GL',
        'Green Lawn Care',
        '(555) 014-2290',
        '(555) 014-7731',
        '77 Birch Road, Springfield, IL 62704',
        'Invoice',
        'Number and date after Save · Due on receipt',
        JOB_TITLE,
        'For',
        'Maple Grove Townhomes',
        '418 Cedar Lane, Springfield, IL 62704',
        '(555) 013-4472',
        'Items',
        'Item',
        '$0.00 × 0',
        'Choose items',
        'Subtotal',
        'Total',
        'Cancel',
        'Save',
      ];
      expect(inOrder(whole, order), `in this order: ${order.join(' | ')}\nshown: ${whole}`).toBe(
        true,
      );
      expect(whole).not.toContain('Estimate');
    });

    it('with no Line items shows two placeholder rows hidden from screen readers, $0.00 with no tax line, and Save inactive', async () => {
      await openForm();

      const rows = [...root().querySelectorAll<HTMLElement>('.empty-row')];
      expect(rows).toHaveLength(2);
      for (const row of rows) {
        expect(row.closest('[aria-hidden="true"]')).not.toBeNull();
        // Its elements with no element inside, in order: the two texts and nothing else (BUG-016).
        const leaves = [...row.querySelectorAll('*')].filter((leaf) => leaf.children.length === 0);
        expect(leaves.map((leaf) => text(leaf))).toEqual(['Item', '$0.00 × 0']);
      }
      const whole = text(root());
      expect(whole).toMatch(total('Subtotal', '$0.00'));
      expect(whole).not.toMatch(TAX_LINE);
      expect(whole).toMatch(total('Total', '$0.00'));
      expect(isInactive(save())).toBe(true);
    });

    it("takes the Customer's name, address and phone from the Job and offers no way to change them", async () => {
      await openForm();

      expect(
        root().querySelectorAll(
          'input, textarea, select, [role="textbox"], [role="combobox"], [contenteditable="true"]',
        ),
      ).toHaveLength(0);
      for (const name of ['Choose customer', 'Choose job', 'Change', 'Delete invoice']) {
        expect(controlsNamed(root(), name), name).toHaveLength(0);
      }
    });

    for (const [label, shown] of [
      ['a Canceled Job', estimateJob({ status: JobStatus.Canceled })],
      ['a Completed Job', estimateJob({ status: JobStatus.Completed })],
      ['a Job with an Estimate', estimateJob({ estimate: ESTIMATE })],
      ['a Job with an Invoice', estimateJob({ invoice: INVOICE })],
    ] as const) {
      it(`opened on ${label} goes back to the Job with no banner and no sheet, and Back does not return to the form`, async () => {
        readJob.mockReturnValue(of(shown));
        jobScreenGet.mockReturnValue(of(shown));

        await openForm();
        await settleAfterBack();

        expect(url()).toBe(JOB_URL);
        expect(text(root())).not.toContain("Couldn't");
        expect(controlsNamed(root(), 'Save')).toHaveLength(0);
        expect(root().querySelector('app-document-sheet')).toBeNull();

        location.back();
        await settleAfterBack();
        expect(url()).toBe('/');
        expect(createInvoice).not.toHaveBeenCalled();
      });
    }

    it('opened directly on a Job with an Estimate opens the Job in place of the form, not the Estimate', async () => {
      readJob.mockReturnValue(of(estimateJob({ estimate: ESTIMATE })));
      jobScreenGet.mockReturnValue(of(estimateJob({ estimate: ESTIMATE })));

      await harness.navigateByUrl(FORM_URL);
      await settleAfterBack();

      expect(url()).toBe(JOB_URL);
    });

    it.each([
      ['an Estimate', estimateJob({ estimate: ESTIMATE }), 'This job already has an estimate.'],
      ['an Invoice', estimateJob({ invoice: INVOICE }), 'This job already has an invoice.'],
    ])(
      'opened on an Active Job with %s, once back on the Job, shows the toast "%s" with the blue "i"',
      async (_label, shown, message) => {
        readJob.mockReturnValue(of(shown));
        jobScreenGet.mockReturnValue(of(shown));

        await openForm();
        await settleAfterBack();

        expect(url()).toBe(JOB_URL);
        expect(toast()).toMatchObject({ message, kind: 'changed' });
      },
    );

    it.each([JobStatus.Canceled, JobStatus.Completed])(
      'opened on a %s Job, even one with an Estimate, goes back to the Job with no toast',
      async (status) => {
        const shown = estimateJob({ status, estimate: ESTIMATE });
        readJob.mockReturnValue(of(shown));
        jobScreenGet.mockReturnValue(of(shown));

        await openForm();
        await settleAfterBack();

        expect(url()).toBe(JOB_URL);
        expect(toast()).toBeNull();
      },
    );

    it('when the Job cannot be read shows "Couldn\'t load…" with Try again and no active Save; Try again shows the form', async () => {
      readJob.mockReturnValueOnce(throwError(offline));

      await openForm();

      expect(text(root())).toContain(LOAD_ERROR);
      expect(text(root())).not.toContain(JOB_TITLE);
      const saveNow = button('Save');
      expect(saveNow === null || isInactive(saveNow)).toBe(true);

      await tap(button('Try again'), 'Try again');

      expect(readJob).toHaveBeenCalledTimes(2);
      expect(text(root())).toContain(JOB_TITLE);
    });

    // #634 (case 6): a Job deleted meanwhile, as on return from Tax & Time zone.
    it('opened on a Job that was deleted (404) goes back to the Job with no "Couldn\'t load…" and no toast, and the Job says it no longer exists', async () => {
      await harness.navigateByUrl(JOB_URL);
      await settle();
      readJob.mockReturnValue(
        throwError(() => problem(404, ApiProblemDetailsCode.Resource_not_found)),
      );
      jobScreenGet.mockReturnValue(
        throwError(() => problem(404, ApiProblemDetailsCode.Resource_not_found)),
      );

      await harness.navigateByUrl(FORM_URL);
      await settle();
      await settleAfterBack();

      expect(url()).toBe(JOB_URL);
      expect(text(root())).not.toContain(LOAD_ERROR);
      expect(text(root())).toContain(JOB_NOT_FOUND);
      expect(root().querySelector('app-document-sheet')).toBeNull();
      expect(toast()).toBeNull();
    });

    // Changed after the review of #634 (decision C2): the failed load says the Job is gone, and Try again goes back.
    it('opened on a Job that was deleted (404), when the way back does not happen, says "This job no longer exists." with Try again and no toast; Try again goes back to the Job', async () => {
      await harness.navigateByUrl(JOB_URL);
      await settle();
      readJob.mockReturnValue(
        throwError(() => problem(404, ApiProblemDetailsCode.Resource_not_found)),
      );
      jobScreenGet.mockReturnValue(
        throwError(() => problem(404, ApiProblemDetailsCode.Resource_not_found)),
      );
      const back = stallWayBack();

      try {
        await harness.navigateByUrl(FORM_URL);
        await settle();
        await settleAfterBack();

        expect(back).toHaveBeenCalled();
        expect(url()).toBe(FORM_URL);
        expect(text(root())).toContain(JOB_NOT_FOUND);
        expect(text(root())).not.toContain(LOAD_ERROR);
        expect(button('Try again')).not.toBeNull();
        expect(toast()).toBeNull();
      } finally {
        back.mockRestore();
      }

      await tap(button('Try again'), 'Try again');
      await settleAfterBack();

      expect(url()).toBe(JOB_URL);
      expect(text(root())).toContain(JOB_NOT_FOUND);
      expect(root().querySelector('app-document-sheet')).toBeNull();
    });

    // After the review of #634 (decision C2): only the Job's `404 resource.not_found` means the Job was deleted.
    it('opened on a Job whose read answers a 404 with no body shows "Couldn\'t load…" with Try again and stays, with no way back tried', async () => {
      await harness.navigateByUrl(JOB_URL);
      await settle();
      readJob.mockReturnValue(throwError(() => new SwaggerException('x', 404, '', {}, null)));
      const back = stallWayBack();

      try {
        await harness.navigateByUrl(FORM_URL);
        await settle();
        await settleAfterBack();

        expect(back).not.toHaveBeenCalled();
        expect(url()).toBe(FORM_URL);
        expect(text(root())).toContain(LOAD_ERROR);
        expect(button('Try again')).not.toBeNull();
        expect(toast()).toBeNull();
      } finally {
        back.mockRestore();
      }
    });
  });

  describe('Line items', () => {
    function picker(): HTMLElement | null {
      return root().querySelector<HTMLElement>('app-item-picker');
    }

    function pickerRow(name: string): HTMLElement {
      const found = [...picker()!.querySelectorAll<HTMLElement>('[role="checkbox"]')].find(
        (candidate) => text(candidate).includes(name),
      );
      expect(found, `${name} in the picker`).toBeTruthy();
      return found!;
    }

    it('Choose items reads My Items and opens the picker; its Save adds the rows, and the totals follow with the tax', async () => {
      createInvoice.mockReturnValue(new Subject<InvoiceResponse>());
      await openForm();

      await tap(button('Choose items'), 'Choose items');
      expect(listItems).toHaveBeenCalledOnce();
      await tap(pickerRow('Lawn mowing and edging'), 'Lawn mowing and edging');
      await tap(pickerRow('Mulch, 2 cubic yards'), 'Mulch');
      await tap(button('Save', picker()!), 'Save in the picker');

      expect(picker()).toBeNull();
      expect(root().querySelectorAll('.empty-row')).toHaveLength(0);
      const whole = text(root());
      expect(inOrder(whole, ['Lawn mowing and edging', 'Mulch, 2 cubic yards'])).toBe(true);
      expect(whole).toMatch(total('Subtotal', '$155.00'));
      expect(whole).toMatch(/Sales tax \(8\.25%\)\s*\$7\.43/);
      expect(whole).toMatch(total('Total', '$162.43'));
      expect(isInactive(save())).toBe(false);
    });

    it('+, − and ✕ change the rows, and at 20 rows Choose items says "An invoice can have up to 20 items."', async () => {
      await openForm();
      await giveItems();

      await tap(button('Increase quantity of Hedge trimming'), '+');
      expect(text(root())).toMatch(total('Subtotal', '$395.00'));
      await tap(button('Remove Lawn mowing and edging'), '✕');
      expect(text(root())).toMatch(total('Subtotal', '$330.00'));

      await giveItems(
        Array.from({ length: 20 }, (_, index) => ({ ...LINE_ITEMS[0], id: `r-${index}` })),
      );

      expect(isInactive(button('Choose items')!)).toBe(true);
      expect(text(root())).toContain('An invoice can have up to 20 items.');
    });

    it('with 18 rows the picker refuses a third tick with "An invoice can have up to 20 items." (BUG-022)', async () => {
      await openForm();
      await giveItems(
        Array.from({ length: 18 }, (_, index) => ({ ...LINE_ITEMS[0], id: `r-${index}` })),
      );
      await tap(button('Choose items'), 'Choose items');

      await tap(pickerRow('Hedge trimming'), 'Hedge trimming');
      await tap(pickerRow('Supply line'), 'Supply line');
      await tap(pickerRow('Mulch, 2 cubic yards'), 'Mulch');

      expect(pickerRow('Mulch, 2 cubic yards').getAttribute('aria-checked')).toBe('false');
      const shown = text(picker()!);
      expect(shown).toContain('An invoice can have up to 20 items.');
      expect(shown).not.toContain('An estimate can have up to 20 items.');
      expect(shown).not.toContain('You can add');
    });
  });

  describe('Save', () => {
    it('sends the Line items for this Job once, and a second tap while it is on its way sends nothing', async () => {
      const answer = new Subject<InvoiceResponse>();
      createInvoice.mockReturnValue(answer);
      await openForm();
      await giveItems();

      await tap(save(), 'Save');
      await tap(save(), 'Save');

      expect(createInvoice).toHaveBeenCalledOnce();
      expect(createInvoice).toHaveBeenCalledWith(JOB_ID, ITEMS);
      expect(createEstimate).not.toHaveBeenCalled();

      answer.next(savedInvoice());
      answer.complete();
      await settle();

      expect(createInvoice).toHaveBeenCalledOnce();
    });

    it('after Save opens the Invoice screen in place of the form, with "‹ Job" and the title "Invoice"; Back goes to the Job', async () => {
      createInvoice.mockReturnValue(of(savedInvoice()));
      await openForm();
      await giveItems();

      await tap(save(), 'Save');

      expect(url()).toBe(`/jobs/${JOB_ID}/invoices/i-1`);
      expect(headerTitle(root())).toBe('Invoice');
      expect(headerBack(root(), 'Job')).not.toBeNull();
      for (const name of ['Cancel', 'Save', 'Choose items']) {
        expect(controlsNamed(root(), name), name).toHaveLength(0);
      }

      location.back();
      await settleAfterBack();

      expect(url()).toBe(JOB_URL);
    });

    it('when the Invoice screen does not open after a 201, the form stays empty and clean, so the Invoice is not sent again', async () => {
      createInvoice.mockReturnValue(of(savedInvoice()));
      await openForm();
      await giveItems();
      const router = TestBed.inject(Router);
      const navigateByUrl = router.navigateByUrl.bind(router);
      // Only the navigation to the saved Invoice does not happen.
      const navigate = vi
        .spyOn(router, 'navigateByUrl')
        .mockImplementation((target, extras) =>
          String(target).endsWith('/invoices/i-1')
            ? Promise.resolve(false)
            : navigateByUrl(target, extras),
        );
      try {
        await tap(save(), 'Save');
        await settleAfterBack();
      } finally {
        navigate.mockRestore();
      }

      expect(url()).toBe(FORM_URL);
      expect(createInvoice).toHaveBeenCalledOnce();
      expect(root().querySelectorAll('.empty-row')).toHaveLength(2);
      expect(isInactive(save())).toBe(true);

      await tap(save(), 'Save');
      expect(createInvoice).toHaveBeenCalledOnce();

      await tap(button('Cancel'), 'Cancel');

      expect(dialogNamed('Discard changes?')).toBeNull();
      expect(url()).toBe(JOB_URL);
    });

    it('with a Taxable item and the rate 0 sends nothing and opens "Set up tax rate" with the Invoice words', async () => {
      readProfile.mockReturnValue(of(companyProfile(NO_TAX)));
      await openForm();
      await giveItems();

      await tap(save(), 'Save');

      expect(createInvoice).not.toHaveBeenCalled();
      const dialog = dialogNamed('Set up tax rate');
      expect(dialog, 'the pop-up "Set up tax rate"').not.toBeNull();
      expect(text(dialog!)).toContain(POP_UP_TEXT);
      expect(controlsNamed(dialog!, 'Go to Settings')).toHaveLength(1);
      expect(text(root())).not.toContain(SAVE_ERROR);
    });

    it('Go to Settings opens Tax & Time zone with "‹ Invoice", and Back returns to the form with the rows kept', async () => {
      readProfile.mockReturnValue(of(companyProfile(NO_TAX)));
      await openForm();
      await giveItems();
      await tap(save(), 'Save');

      await tap(button('Go to Settings', dialogNamed('Set up tax rate')!), 'Go to Settings');

      expect(url()).toBe(SETTINGS_URL);
      expect(TestBed.inject(Router).lastSuccessfulNavigation()?.extras.state).toEqual({
        returnTarget: { label: 'Invoice', url: FORM_URL },
      });
      expect(dialogNamed('Discard changes?')).toBeNull();

      readProfile.mockReturnValue(of(companyProfile()));
      location.back();
      await settleAfterBack();

      expect(url()).toBe(FORM_URL);
      expect(readProfile).toHaveBeenCalledTimes(2);
      const whole = text(root());
      expect(
        inOrder(
          whole,
          ITEMS.map((item) => item.name!),
        ),
      ).toBe(true);
      expect(whole).toMatch(total('Total', '$282.43'));
      expect(createInvoice).not.toHaveBeenCalled();
    });

    it("on the server's estimate.tax_rate_required opens the same pop-up, with no banner", async () => {
      createInvoice.mockReturnValue(
        throwError(() => refusedOnItems(ApiFieldErrorCode.Estimate_tax_rate_required)),
      );
      await openForm();
      await giveItems();

      await tap(save(), 'Save');

      expect(createInvoice).toHaveBeenCalledOnce();
      expect(text(dialogNamed('Set up tax rate')!)).toContain(POP_UP_TEXT);
      expect(text(root())).not.toContain(SAVE_ERROR);
      expect(url()).toBe(FORM_URL);
    });
  });

  describe('failures', () => {
    it.each([ApiFieldErrorCode.Job_locked, ApiFieldErrorCode.Job_completed_locked])(
      'on %s closes the form with no banner and no toast, and the Job is read again',
      async (code) => {
        createInvoice.mockReturnValue(throwError(() => refusedOnJobId(code)));
        await openForm();
        await giveItems();
        const readsBefore = jobScreenGet.mock.calls.length;

        await tap(save(), 'Save');

        expect(url()).toBe(JOB_URL);
        expect(text(root())).not.toContain("Couldn't save");
        expect(jobScreenGet.mock.calls.length).toBeGreaterThan(readsBefore);
        expect(toast()).toBeNull();
      },
    );

    it('on 404 resource.not_found (the Job was deleted) goes back to the Job with no banner', async () => {
      createInvoice.mockReturnValue(
        throwError(() => problem(404, ApiProblemDetailsCode.Resource_not_found)),
      );
      await openForm();
      await giveItems();

      await tap(save(), 'Save');

      expect(url()).toBe(JOB_URL);
      expect(text(root())).not.toContain("Couldn't save");
      expect(toast()).toBeNull();
    });

    it('on a bare 404 with no problem body shows "Couldn\'t save…" with Try again and keeps the rows', async () => {
      createInvoice.mockReturnValue(throwError(() => new SwaggerException('x', 404, '', {}, null)));
      await openForm();
      await giveItems();

      await tap(save(), 'Save');

      expect(url()).toBe(FORM_URL);
      expect(text(root())).toContain(SAVE_ERROR);
      expect(button('Try again')).not.toBeNull();
      expect(text(root())).toMatch(total('Subtotal', '$275.00'));
      expect(
        inOrder(
          text(root()),
          ITEMS.map((item) => item.name!),
        ),
      ).toBe(true);
    });

    it('on invoice.estimate_exists goes back to the Job and shows the toast "This job already has an estimate." with the blue "i"', async () => {
      createInvoice.mockReturnValue(
        throwError(() => refusedOnJobId(ApiFieldErrorCode.Invoice_estimate_exists)),
      );
      await openForm();
      await giveItems();
      const readsBefore = jobScreenGet.mock.calls.length;

      await tap(save(), 'Save');

      expect(url()).toBe(JOB_URL);
      expect(jobScreenGet.mock.calls.length).toBeGreaterThan(readsBefore);
      expect(text(root())).not.toContain("Couldn't save");
      expect(toast()).toMatchObject({
        message: 'This job already has an estimate.',
        kind: 'changed',
      });
    });

    it('on 409 invoice.already_exists goes back to the Job and shows the toast "This job already has an invoice." with the blue "i"', async () => {
      createInvoice.mockReturnValue(
        throwError(() => problem(409, ApiProblemDetailsCode.Invoice_already_exists)),
      );
      await openForm();
      await giveItems();

      await tap(save(), 'Save');

      expect(url()).toBe(JOB_URL);
      expect(text(root())).not.toContain("Couldn't save");
      expect(toast()).toMatchObject({
        message: 'This job already has an invoice.',
        kind: 'changed',
      });
    });

    it('a Save refused with estimate.too_many_items shows "An invoice can have up to 20 items." with no Try again', async () => {
      createInvoice.mockReturnValue(
        throwError(() => refusedOnItems(ApiFieldErrorCode.Estimate_too_many_items)),
      );
      await openForm();
      await giveItems();

      await tap(save(), 'Save');

      expect(url()).toBe(FORM_URL);
      expect(text(root())).toContain('An invoice can have up to 20 items.');
      expect(text(root())).not.toContain('An estimate can have up to 20 items.');
      expect(button('Try again')).toBeNull();
      expect(text(root())).not.toContain(SAVE_ERROR);
    });

    it('a Save refused with another estimate.* code on the items shows its own text', async () => {
      createInvoice.mockReturnValue(
        throwError(() => refusedOnItems(ApiFieldErrorCode.Estimate_items_required)),
      );
      await openForm();
      await giveItems();

      await tap(save(), 'Save');

      expect(url()).toBe(FORM_URL);
      expect(button('Try again')).toBeNull();
      expect(text(root())).not.toContain(SAVE_ERROR);
      expect(text(root())).not.toContain('can have up to 20 items.');
    });

    it.each([
      ['invoice.estimate_exists', () => refusedOnJobId(ApiFieldErrorCode.Invoice_estimate_exists)],
      ['invoice.already_exists', () => problem(409, ApiProblemDetailsCode.Invoice_already_exists)],
    ])(
      'on %s, when the way back to the Job does not happen, shows no toast and keeps the form with its rows',
      async (_code, refusal) => {
        createInvoice.mockReturnValue(throwError(refusal));
        await openForm();
        await giveItems();
        const router = TestBed.inject(Router);
        // The step back is skipped (the same URL again), as a navigation that does not end.
        const back = vi
          .spyOn(
            harness.fixture.debugElement
              .query(By.directive(InvoicesHost))
              .injector.get(AppHistoryService),
            'back',
          )
          .mockImplementation(() => void router.navigateByUrl(router.url));

        try {
          await tap(save(), 'Save');

          expect(back).toHaveBeenCalledOnce();
          expect(url()).toBe(FORM_URL);
          expect(toast()).toBeNull();
          expect(text(root())).toMatch(total('Subtotal', '$275.00'));
          expect(
            inOrder(
              text(root()),
              ITEMS.map((item) => item.name!),
            ),
          ).toBe(true);
        } finally {
          back.mockRestore();
        }
      },
    );

    it('with no signal shows "Couldn\'t save…" with Try again and keeps the items; Try again sends them again', async () => {
      createInvoice
        .mockReturnValueOnce(throwError(offline))
        .mockReturnValueOnce(of(savedInvoice()));
      await openForm();
      await giveItems();

      await tap(save(), 'Save');

      expect(url()).toBe(FORM_URL);
      expect(text(root())).toContain(SAVE_ERROR);
      expect(text(root())).toMatch(total('Subtotal', '$275.00'));

      await tap(button('Try again'), 'Try again');

      expect(createInvoice).toHaveBeenCalledTimes(2);
      expect(createInvoice).toHaveBeenLastCalledWith(JOB_ID, ITEMS);
      expect(url()).toBe(`/jobs/${JOB_ID}/invoices/i-1`);
    });

    it('on resource.changed_elsewhere shows the amber banner with Reload and keeps the items; Reload reads the Job and the profile, then Save sends again', async () => {
      createInvoice
        .mockReturnValueOnce(
          throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
        )
        .mockReturnValueOnce(of(savedInvoice()));
      await openForm();
      await giveItems();

      await tap(save(), 'Save');

      expect(url()).toBe(FORM_URL);
      expect(text(root())).toContain(CHANGED_ELSEWHERE);
      expect(text(root())).toMatch(total('Subtotal', '$275.00'));

      await tap(button('Reload'), 'Reload');

      expect(readJob).toHaveBeenCalledTimes(2);
      expect(readProfile).toHaveBeenCalledTimes(2);
      expect(text(root())).not.toContain(CHANGED_ELSEWHERE);
      expect(text(root())).toMatch(total('Subtotal', '$275.00'));

      await tap(save(), 'Save');

      expect(createInvoice).toHaveBeenCalledTimes(2);
      expect(url()).toBe(`/jobs/${JOB_ID}/invoices/i-1`);
    });

    it.each([
      [
        'now has an Estimate',
        estimateJob({ estimate: ESTIMATE }),
        'This job already has an estimate.',
      ],
      ['now has an Invoice', estimateJob({ invoice: INVOICE }), 'This job already has an invoice.'],
      ['is now Canceled', estimateJob({ status: JobStatus.Canceled }), null],
    ])(
      'Reload of the conflict banner on a Job that %s goes back to the Job, with the toast %s',
      async (_label, shown, expectedToast) => {
        createInvoice.mockReturnValueOnce(
          throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
        );
        await openForm();
        await giveItems();
        await tap(save(), 'Save');
        readJob.mockReturnValue(of(shown));
        jobScreenGet.mockReturnValue(of(shown));

        await tap(button('Reload'), 'Reload');
        await settleAfterBack();

        expect(url()).toBe(JOB_URL);
        expect(text(root())).not.toContain(CHANGED_ELSEWHERE);
        expect(createInvoice).toHaveBeenCalledOnce();
        expect(toast()).toEqual(
          expectedToast
            ? expect.objectContaining({ message: expectedToast, kind: 'changed' })
            : null,
        );
      },
    );

    // #634 (case 3): Reload of a deleted Job no longer hangs on the banner.
    it('Reload of the conflict banner on a Job that was deleted (404) goes back to the Job with no banner and no toast', async () => {
      createInvoice.mockReturnValueOnce(
        throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
      );
      await openForm();
      await giveItems();
      await tap(save(), 'Save');
      readJob.mockReturnValue(
        throwError(() => problem(404, ApiProblemDetailsCode.Resource_not_found)),
      );
      jobScreenGet.mockReturnValue(
        throwError(() => problem(404, ApiProblemDetailsCode.Resource_not_found)),
      );

      await tap(button('Reload'), 'Reload');
      await settleAfterBack();

      expect(url()).toBe(JOB_URL);
      expect(text(root())).not.toContain(CHANGED_ELSEWHERE);
      expect(text(root())).toContain(JOB_NOT_FOUND);
      expect(toast()).toBeNull();
      expect(createInvoice).toHaveBeenCalledOnce();
    });

    // #634 (decision C2): a 404 with no body is not the Job's answer, so the typed items stay.
    it('Reload of the conflict banner whose Job read answers a 404 with no body keeps the banner and the items, with no way back tried', async () => {
      createInvoice.mockReturnValueOnce(
        throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
      );
      await openForm();
      await giveItems();
      await tap(save(), 'Save');
      readJob.mockReturnValue(throwError(() => new SwaggerException('x', 404, '', {}, null)));
      const back = stallWayBack();

      try {
        await tap(button('Reload'), 'Reload');

        expect(back).not.toHaveBeenCalled();
        expect(url()).toBe(FORM_URL);
        expect(text(root())).toContain(CHANGED_ELSEWHERE);
        expect(text(root())).toMatch(total('Subtotal', '$275.00'));
        expect(toast()).toBeNull();
      } finally {
        back.mockRestore();
      }
    });

    it('Reload of the conflict banner on a Job that was deleted (404) keeps the banner and shows no toast while the way back does not happen', async () => {
      createInvoice.mockReturnValueOnce(
        throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
      );
      await openForm();
      await giveItems();
      await tap(save(), 'Save');
      readJob.mockReturnValue(
        throwError(() => problem(404, ApiProblemDetailsCode.Resource_not_found)),
      );
      const back = stallWayBack();

      try {
        await tap(button('Reload'), 'Reload');

        expect(back).toHaveBeenCalledOnce();
        expect(url()).toBe(FORM_URL);
        expect(text(root())).toContain(CHANGED_ELSEWHERE);
        expect(text(root())).toMatch(total('Subtotal', '$275.00'));
        expect(toast()).toBeNull();
      } finally {
        back.mockRestore();
      }
    });
  });

  describe('closing', () => {
    function discardDialog(): HTMLElement | null {
      return dialogNamed('Discard changes?');
    }

    it('Cancel with no rows closes the form at once, with no dialog', async () => {
      await openForm();

      await tap(button('Cancel'), 'Cancel');

      expect(discardDialog()).toBeNull();
      expect(url()).toBe(JOB_URL);
    });

    it('Cancel with rows asks "Discard changes?" with Keep editing first; Discard closes the form', async () => {
      await openForm();
      await giveItems();

      await tap(button('Cancel'), 'Cancel');

      const dialog = discardDialog();
      expect(dialog).not.toBeNull();
      expect(
        [...dialog!.querySelectorAll('button')].map((candidate) => accessibleName(candidate)),
      ).toEqual(['Keep editing', 'Discard']);

      await tap(button('Keep editing', dialog!), 'Keep editing');
      expect(url()).toBe(FORM_URL);

      await tap(button('Cancel'), 'Cancel');
      await tap(button('Discard', discardDialog()!), 'Discard');

      expect(url()).toBe(JOB_URL);
      expect(createInvoice).not.toHaveBeenCalled();
    });

    it('"‹ Job" asks "Discard changes?" with rows, and closes the form at once with none', async () => {
      await openForm();
      await giveItems();

      await tap(headerBack(root(), 'Job'), '‹ Job');

      expect(discardDialog()).not.toBeNull();
      expect(url()).toBe(FORM_URL);

      await tap(button('Keep editing', discardDialog()!), 'Keep editing');
      await giveItems([]);
      await tap(headerBack(root(), 'Job'), '‹ Job');

      expect(discardDialog()).toBeNull();
      expect(url()).toBe(JOB_URL);
    });

    it('Back asks "Discard changes?" with rows and stays on the form; with none it returns to the Job', async () => {
      await openForm();
      await giveItems();

      location.back();
      await settleAfterBack();

      expect(discardDialog()).not.toBeNull();
      expect(url()).toBe(FORM_URL);

      await tap(button('Keep editing', discardDialog()!), 'Keep editing');
      await giveItems([]);
      location.back();
      await settleAfterBack();

      expect(discardDialog()).toBeNull();
      expect(url()).toBe(JOB_URL);
    });

    it('Back with the Item picker open closes the picker first and keeps the form', async () => {
      await openForm();
      await tap(button('Choose items'), 'Choose items');
      expect(root().querySelector('app-item-picker')).not.toBeNull();

      location.back();
      await settleAfterBack();

      expect(root().querySelector('app-item-picker')).toBeNull();
      expect(url()).toBe(FORM_URL);

      location.back();
      await settleAfterBack();

      expect(url()).toBe(JOB_URL);
    });
  });
});
