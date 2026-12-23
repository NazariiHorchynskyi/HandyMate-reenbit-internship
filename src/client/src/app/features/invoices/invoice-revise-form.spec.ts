import { Location } from '@angular/common';
import { SpyLocation, provideLocationMocks } from '@angular/common/testing';
import { WritableSignal, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRouteSnapshot, Router, Routes, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, of, throwError } from 'rxjs';
import {
  ApiFieldErrorCode,
  ApiProblemDetailsCode,
  InvoiceResponse,
  InvoiceStatus,
  JobResponse,
  LineItemRequest,
  MeResponse,
  ProviderProfileResponse,
  SwaggerException,
} from '../../api/generated/api-client';
import { CurrentUserService } from '../../auth/current-user.service';
import { AppHistoryService } from '../../layout/provider-shell/app-history.service';
import { DocumentFormService } from '../../shared/documents/document-form.service';
import { DocumentSheet } from '../../shared/documents/document-sheet/document-sheet';
import {
  ITEMS,
  JOB_ID,
  ME,
  OtherScreen,
  accessibleName,
  companyProfile,
  controlsNamed,
  estimateJob,
  inOrder,
  isInactive,
  savedInvoice,
  text,
} from '../../shared/documents/documents.testing';
import { APP_HISTORY } from '../../shared/history/app-history';
import { CatalogItemService } from '../../shared/items/catalog-item.service';
import { VISIT_NOW, VisitNow } from '../../shared/time/visit-now';
import { Toast, ToastService } from '../../shared/ui/toast/toast.service';
import { JobService } from '../jobs/job.service';
import { JOBS_ROUTES } from '../jobs/jobs.routes';
import { InvoiceService } from './invoice.service';
import { INVOICES_ROUTES } from './invoices.routes';
import { InvoicesHost, headerBack, headerTitle } from './invoices.testing';

/*
 * The Revise invoice form (Design Note 5.11-T2; layouts `layouts/invoice-revise/`) at
 * `/jobs/job-1/invoices/i-1/revise`: the shared document form in its Revise invoice mode, over the real Invoice screen
 * over the real Job screen, with the real header and routes. The form's calls are stubbed at `DocumentFormService`, the
 * Invoice screen's at `InvoiceService` (both read the same Invoice), the Job screen's at `JobService`. The twin of
 * `estimate-form-revise.spec.ts`. The form is opened by its URL; the Revise button that opens it is tested in
 * `invoice-page/invoice-page-answers.spec.ts`.
 */

const NOW: VisitNow = { date: '2026-12-10', time: '09:00' };
const JOB_URL = `/jobs/${JOB_ID}`;
const INVOICE_URL = `${JOB_URL}/invoices/i-1`;
const REVISE_URL = `${INVOICE_URL}/revise`;
const EDIT_URL = `${INVOICE_URL}/edit`;
const LIST_URL = '/invoices';
const SAVE_ERROR = "Couldn't save. Check your signal and try again. Nothing you typed is lost.";
const CHANGED_ELSEWHERE = 'This was changed on another device. Reload to see the latest.';
/** The toast of an Invoice that left the Rejected status while the form was open (#634, case 4). */
const CANT_REVISE = { message: "This invoice can't be revised any more.", kind: 'changed' };
const TAB = { label: 'Jobs', icon: 'jobs', order: 2 };
const COMMENT = 'Can you do $250?';

function offline(): unknown {
  return new SwaggerException('x', 0, '', {}, null);
}

function problem(status: number, code: ApiProblemDetailsCode): unknown {
  return { type: 't', title: 'x', status, code };
}

/** What the server sends for an Invoice that is not Rejected: `400 validation.failed` with the code on `id`. */
function notRevisable(): unknown {
  return {
    type: 't',
    title: 'x',
    status: 400,
    code: ApiProblemDetailsCode.Validation_failed,
    errors: [{ field: 'id', code: ApiFieldErrorCode.Invoice_not_revisable }],
  };
}

/** The Rejected I-0001 with the Customer's comment, version 3. */
function rejected(more: Partial<InvoiceResponse> = {}): InvoiceResponse {
  return {
    ...savedInvoice('i-1'),
    status: InvoiceStatus.Rejected,
    createdOn: '2026-12-08',
    customerName: 'Dana Pryor',
    customerComment: COMMENT,
    rejectedOn: '2026-12-09',
    version: 3,
    ...more,
  };
}

/** The Invoice after a Revise (or a stale read of one): Pending, no comment. */
function pending(more: Partial<InvoiceResponse> = {}): InvoiceResponse {
  return rejected({
    status: InvoiceStatus.Pending,
    customerComment: undefined,
    rejectedOn: undefined,
    version: 4,
    ...more,
  });
}

function jobWithInvoice(status: InvoiceStatus): JobResponse {
  return estimateJob({
    invoice: {
      id: 'i-1',
      number: 'I-0001',
      status,
      createdOn: '2026-12-08',
      subtotal: 275,
      total: 282.43,
      version: 3,
    },
  });
}

describe('DocumentFormPage: the Revise invoice form', () => {
  let harness: RouterTestingHarness;
  let location: SpyLocation;
  let readInvoice: ReturnType<typeof vi.fn<(id: string) => Observable<InvoiceResponse>>>;
  let revise: ReturnType<
    typeof vi.fn<
      (
        id: string,
        version: number,
        items: readonly LineItemRequest[],
      ) => Observable<InvoiceResponse>
    >
  >;
  let update: ReturnType<typeof vi.fn>;
  let remove: ReturnType<typeof vi.fn>;
  let readProfile: ReturnType<typeof vi.fn<(id: string) => Observable<ProviderProfileResponse>>>;
  let user: WritableSignal<MeResponse | null>;

  const jobsRoutes: Routes = JOBS_ROUTES.map((route) =>
    route.path === '' ? { path: '', title: 'Jobs', component: OtherScreen } : route,
  );

  beforeEach(async () => {
    readInvoice = vi.fn(() => of(rejected()));
    revise = vi.fn(() => of(pending()));
    update = vi.fn();
    remove = vi.fn();
    readProfile = vi.fn(() => of(companyProfile()));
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
              { path: 'invoices', title: 'Invoices', component: OtherScreen },
              { path: 'more/tax-and-time-zone', title: 'Tax & Time zone', component: OtherScreen },
            ],
          },
        ]),
        {
          provide: DocumentFormService,
          useValue: {
            create: vi.fn(),
            createInvoice: vi.fn(),
            get: vi.fn(),
            job: vi.fn(() => of(estimateJob())),
            profile: readProfile,
            getInvoice: readInvoice,
            updateInvoice: update,
            reviseInvoice: revise,
            deleteInvoice: remove,
          },
        },
        { provide: InvoiceService, useValue: { get: readInvoice, generateLink: vi.fn() } },
        {
          provide: JobService,
          useValue: {
            get: vi.fn((): Observable<JobResponse> => of(jobWithInvoice(InvoiceStatus.Rejected))),
          },
        },
        {
          provide: CatalogItemService,
          useValue: { list: vi.fn(() => of([])), create: vi.fn(), update: vi.fn(), get: vi.fn() },
        },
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
    TestBed.inject(Router).setUpLocationChangeListener();
    location = TestBed.inject(Location) as SpyLocation;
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

  /** Lets the router handle a popstate (browser Back): it reacts to it in a `setTimeout`. */
  async function settleAfterBack(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    await settle();
  }

  /**
   * The screen it was opened from (the Job, or the Invoices list), the Rejected Invoice screen and the revise form over
   * it, as the Revise button opens it, with the return target the Invoice screen was opened with.
   */
  async function openRevise(
    returnTarget: { label: string; url: string } = { label: 'Job', url: JOB_URL },
  ): Promise<void> {
    await harness.navigateByUrl(returnTarget.url);
    await settle();
    await TestBed.inject(Router).navigateByUrl(INVOICE_URL, { state: { returnTarget } });
    await settle();
    await TestBed.inject(Router).navigateByUrl(REVISE_URL, { state: { returnTarget } });
    await settle();
  }

  function button(name: string, scope: ParentNode = root()): HTMLElement | null {
    return controlsNamed(scope, name)[0] ?? null;
  }

  async function tap(control: HTMLElement | null | undefined, name: string): Promise<void> {
    expect(control, name).toBeTruthy();
    control!.click();
    await settle();
  }

  function dialog(name: string): HTMLElement | null {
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

  function sheet(): DocumentSheet {
    const found = harness.fixture.debugElement.query(By.directive(DocumentSheet));
    expect(found, 'the sheet on the form').not.toBeNull();
    return found.componentInstance as DocumentSheet;
  }

  async function changeQuantity(): Promise<void> {
    const [first, ...rest] = sheet().items();
    sheet().items.set([{ ...first, quantity: first.quantity + 1 }, ...rest]);
    await settle();
  }

  function save(): HTMLElement {
    const found = button('Save');
    expect(found, 'Save').not.toBeNull();
    return found!;
  }

  /** The toast of the host, which stands in for the shell and outlives the form. */
  function toast(): Toast | null {
    const host = harness.fixture.debugElement.query(By.directive(InvoicesHost));
    return host.injector.get(ToastService).toast();
  }

  it('opens full screen with the saved lines, "Dana asked:" and the quoted comment on top, Cancel and an active Save, no Delete and no chip', async () => {
    await openRevise();

    expect(readInvoice).toHaveBeenCalledWith('i-1');
    expect(url()).toBe(REVISE_URL);
    expect(routeData()['fullScreen']).toBe(true);
    expect(headerBack(root(), 'Invoice')).not.toBeNull();
    const whole = text(root());
    expect(whole).not.toContain('Dana Pryor asked:');
    expect(
      inOrder(whole, [
        'Dana asked:',
        `"${COMMENT}"`,
        ...ITEMS.map((item) => item.name as string),
        'Cancel',
        'Save',
      ]),
      whole,
    ).toBe(true);
    expect(button('Delete invoice')).toBeNull();
    expect(whole).not.toContain('Rejected');
    expect(whole).not.toContain('Pending');
    expect(isInactive(save())).toBe(false);
  });

  // The header of every edit form is the document's own number, as the Edit invoice form's (layout `revise_form`).
  it('shows "Invoice I-0001" in the header, with "‹ Invoice" as its back (BUG-030)', async () => {
    await openRevise();

    expect(headerTitle(root())).toBe('Invoice I-0001');
    expect(headerBack(root(), 'Invoice')).not.toBeNull();
    expect(headerBack(root(), 'Job')).toBeNull();
  });

  it('opened from the Invoices list, the form still says "‹ Invoice"; Save and Cancel return to the Invoice screen, which keeps "‹ Invoices"', async () => {
    const fromList = { label: 'Invoices', url: LIST_URL };
    await openRevise(fromList);
    expect(headerBack(root(), 'Invoice')).not.toBeNull();

    await tap(button('Cancel'), 'Cancel');
    await settleAfterBack();
    expect(url()).toBe(INVOICE_URL);
    expect(headerBack(root(), 'Invoices')).not.toBeNull();

    await openRevise(fromList);
    readInvoice.mockReturnValue(of(pending()));
    await tap(save(), 'Save');
    await settleAfterBack();

    expect(revise).toHaveBeenCalledOnce();
    expect(url()).toBe(INVOICE_URL);
    expect(headerBack(root(), 'Invoices')).not.toBeNull();
  });

  it('Save with no changes sends one revise with the same rows and the version as read, then shows the Invoice screen which reads again', async () => {
    await openRevise();
    const reads = readInvoice.mock.calls.length;
    readInvoice.mockReturnValue(of(pending()));

    await tap(save(), 'Save');
    await settleAfterBack();

    expect(revise).toHaveBeenCalledOnce();
    const [id, version, items] = revise.mock.calls[0];
    expect(id).toBe('i-1');
    expect(version).toBe(3);
    expect(items).toHaveLength(ITEMS.length);
    expect(items.every((item) => !('id' in item))).toBe(true);
    expect(update).not.toHaveBeenCalled();
    expect(url()).toBe(INVOICE_URL);
    expect(readInvoice.mock.calls.length).toBeGreaterThan(reads);
    expect(text(root())).toContain('Pending');
  });

  it('Save with changed rows sends them', async () => {
    await openRevise();
    await changeQuantity();

    await tap(save(), 'Save');

    expect(revise.mock.calls[0][2][0].quantity).toBe(2);
  });

  it('Cancel with no changes closes at once with no dialog, the Invoice stays Rejected and nothing is sent', async () => {
    await openRevise();

    await tap(button('Cancel'), 'Cancel');
    await settleAfterBack();

    expect(dialog('Discard changes?')).toBeNull();
    expect(url()).toBe(INVOICE_URL);
    expect(text(root())).toContain('Rejected');
    expect(revise).not.toHaveBeenCalled();
  });

  it('a tax rate changed in Settings since the Invoice was sent is no change: Cancel still closes at once with no dialog', async () => {
    readProfile.mockReturnValue(of(companyProfile({ taxRate: 9 })));
    await openRevise();

    await tap(button('Cancel'), 'Cancel');
    await settleAfterBack();

    expect(dialog('Discard changes?')).toBeNull();
    expect(url()).toBe(INVOICE_URL);
    expect(revise).not.toHaveBeenCalled();
  });

  it('"‹ Invoice" with no changes closes at once with no dialog', async () => {
    await openRevise();

    await tap(headerBack(root(), 'Invoice'), '‹ Invoice');
    await settleAfterBack();

    expect(dialog('Discard changes?')).toBeNull();
    expect(url()).toBe(INVOICE_URL);
    expect(revise).not.toHaveBeenCalled();
  });

  it('Cancel with changes asks "Discard changes?"; Discard closes and sends nothing', async () => {
    await openRevise();
    await changeQuantity();

    await tap(button('Cancel'), 'Cancel');
    const discard = dialog('Discard changes?');
    expect(discard).not.toBeNull();
    await tap(button('Discard', discard!), 'Discard');
    await settleAfterBack();

    expect(url()).toBe(INVOICE_URL);
    expect(revise).not.toHaveBeenCalled();
  });

  it('Back with changes asks "Discard changes?" and keeps the form until Discard', async () => {
    await openRevise();
    await changeQuantity();

    location.back();
    await settleAfterBack();

    const discard = dialog('Discard changes?');
    expect(discard).not.toBeNull();
    expect(url()).toBe(REVISE_URL);
    await tap(button('Discard', discard!), 'Discard');
    await settleAfterBack();

    expect(url()).toBe(INVOICE_URL);
    expect(revise).not.toHaveBeenCalled();
  });

  it('Save with no signal shows "Couldn\'t save…", the values stay, and Try again sends again', async () => {
    revise.mockReturnValueOnce(throwError(() => offline()));
    await openRevise();
    await changeQuantity();

    await tap(save(), 'Save');

    expect(text(root())).toContain(SAVE_ERROR);
    expect(url()).toBe(REVISE_URL);
    await tap(button('Try again'), 'Try again');
    await settleAfterBack();

    expect(revise).toHaveBeenCalledTimes(2);
    expect(revise.mock.calls[1][2][0].quantity).toBe(2);
    expect(url()).toBe(INVOICE_URL);
  });

  it('Save with a Taxable item and no tax rate sends nothing and opens "Set up tax rate"', async () => {
    readProfile.mockReturnValue(of(companyProfile({ taxRate: 0 })));
    await openRevise();

    await tap(save(), 'Save');

    expect(revise).not.toHaveBeenCalled();
    const popUp = dialog('Set up tax rate');
    expect(popUp).not.toBeNull();
    expect(text(popUp!)).toContain(
      "This invoice has taxable items, but your tax rate isn't set up",
    );
  });

  it('a trip to Settings from "Set up tax rate" and back keeps what was changed', async () => {
    readProfile.mockReturnValue(of(companyProfile({ taxRate: 0 })));
    await openRevise();
    await changeQuantity();
    await tap(save(), 'Save');
    const popUp = dialog('Set up tax rate');
    expect(popUp).not.toBeNull();
    await tap(button('Go to Settings', popUp!), 'Go to Settings');
    expect(url()).toBe('/more/tax-and-time-zone');

    location.back();
    await settleAfterBack();

    expect(url()).toBe(REVISE_URL);
    expect(isInactive(save())).toBe(false);
    expect(sheet().items()[0].quantity).toBe(2);
    expect(revise).not.toHaveBeenCalled();
  });

  // Changed in #634 (case 4): the toast says why the form closed.
  it('invoice.not_revisable closes the form to the Invoice screen, which reads again, with no banner and the toast "This invoice can\'t be revised any more."', async () => {
    revise.mockReturnValueOnce(throwError(() => notRevisable()));
    await openRevise();
    readInvoice.mockReturnValue(of(pending()));

    await tap(save(), 'Save');
    await settleAfterBack();

    expect(url()).toBe(INVOICE_URL);
    expect(text(root())).not.toContain("Couldn't save");
    expect(text(root())).toContain('Pending');
    expect(revise).toHaveBeenCalledOnce();
    expect(toast()).toMatchObject(CANT_REVISE);
  });

  it('invoice.not_revisable shows no toast while the way back does not happen, and the form works again', async () => {
    revise.mockReturnValueOnce(throwError(() => notRevisable()));
    await openRevise();
    const backTo = vi
      .spyOn(
        harness.fixture.debugElement
          .query(By.directive(InvoicesHost))
          .injector.get(AppHistoryService),
        'backTo',
      )
      .mockResolvedValue(false);

    try {
      await tap(save(), 'Save');
      await settleAfterBack();

      expect(backTo).toHaveBeenCalled();
      expect(url()).toBe(REVISE_URL);
      expect(toast()).toBeNull();
      expect(isInactive(save())).toBe(false);
    } finally {
      backTo.mockRestore();
    }
  });

  it('a 409 shows the conflict banner; Reload reads again, drops the typing and closes the banner', async () => {
    revise.mockReturnValueOnce(
      throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
    );
    await openRevise();
    await changeQuantity();
    await tap(save(), 'Save');
    expect(text(root())).toContain(CHANGED_ELSEWHERE);
    const reads = readInvoice.mock.calls.length;

    await tap(button('Reload'), 'Reload');

    expect(readInvoice.mock.calls.length).toBeGreaterThan(reads);
    expect(text(root())).not.toContain(CHANGED_ELSEWHERE);
    expect(url()).toBe(REVISE_URL);
    expect(isInactive(save())).toBe(false);
    expect(sheet().items()[0].quantity).toBe(1);
  });

  it('a 409 and Reload after a second Reject pins the newest comment, not the old one', async () => {
    revise.mockReturnValueOnce(
      throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
    );
    await openRevise();
    expect(text(root())).toContain(`"${COMMENT}"`);
    await tap(save(), 'Save');
    readInvoice.mockReturnValue(of(rejected({ customerComment: 'Start Monday?', version: 5 })));

    await tap(button('Reload'), 'Reload');

    expect(text(root())).toContain('"Start Monday?"');
    expect(text(root())).not.toContain(`"${COMMENT}"`);
    expect(url()).toBe(REVISE_URL);
  });

  it('a direct URL with no return target in the state has "‹ Invoice", and a 404 leaves to the Job', async () => {
    revise.mockReturnValueOnce(
      throwError(() => problem(404, ApiProblemDetailsCode.Resource_not_found)),
    );
    await harness.navigateByUrl(REVISE_URL);
    await settle();

    expect(headerBack(root(), 'Invoice')).not.toBeNull();
    await tap(save(), 'Save');
    await settleAfterBack();

    expect(url()).toBe(JOB_URL);
  });

  it.each([
    ['no list of errors', { type: 't', title: 'x', status: 400, code: 'validation.failed' }],
    [
      'errors that are not a list',
      { type: 't', title: 'x', status: 400, code: 'validation.failed', errors: 'id' },
    ],
    [
      'a code on another field',
      {
        type: 't',
        title: 'x',
        status: 400,
        code: 'validation.failed',
        errors: [{ field: 'items', code: ApiFieldErrorCode.Invoice_not_revisable }],
      },
    ],
  ])(
    'a 400 with %s is no "not Rejected any more": the form stays open with the save banner',
    async (_name, body) => {
      revise.mockReturnValueOnce(throwError(() => body));
      await openRevise();

      await tap(save(), 'Save');
      await settleAfterBack();

      expect(url()).toBe(REVISE_URL);
      expect(text(root())).toContain("Couldn't save");
    },
  );

  // Changed in #634 (case 4): Reload of an Invoice that left Rejected says why the form closed.
  it('a 409 and Reload when the Invoice is no longer Rejected closes the form to the Invoice screen with the toast', async () => {
    revise.mockReturnValueOnce(
      throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
    );
    await openRevise();
    await tap(save(), 'Save');
    readInvoice.mockReturnValue(of(pending()));

    await tap(button('Reload'), 'Reload');
    await settleAfterBack();

    expect(url()).toBe(INVOICE_URL);
    expect(button('Save')).toBeNull();
    expect(toast()).toMatchObject(CANT_REVISE);
  });

  it('a 409 and Reload when the Invoice is no longer Rejected shows no toast while the way back does not happen, and the form stays', async () => {
    revise.mockReturnValueOnce(
      throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
    );
    await openRevise();
    await tap(save(), 'Save');
    readInvoice.mockReturnValue(of(pending()));
    const backTo = vi
      .spyOn(
        harness.fixture.debugElement
          .query(By.directive(InvoicesHost))
          .injector.get(AppHistoryService),
        'backTo',
      )
      .mockResolvedValue(false);

    try {
      await tap(button('Reload'), 'Reload');
      await settleAfterBack();

      expect(backTo).toHaveBeenCalled();
      expect(url()).toBe(REVISE_URL);
      expect(toast()).toBeNull();
      expect(button('Reload')).not.toBeNull();
    } finally {
      backTo.mockRestore();
    }
  });

  // #634: a change of status raises the version, so the server refuses the Save with a 409 before the status check.
  it('a 409 when the Invoice is no longer Rejected goes straight to the Invoice screen with the toast, with no banner', async () => {
    revise.mockReturnValueOnce(
      throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
    );
    await openRevise();
    readInvoice.mockReturnValue(of(pending()));

    await tap(save(), 'Save');
    await settleAfterBack();

    expect(url()).toBe(INVOICE_URL);
    expect(text(root())).not.toContain(CHANGED_ELSEWHERE);
    expect(toast()).toMatchObject(CANT_REVISE);
  });

  it('a 404 (deleted elsewhere) leaves for where the Invoice was opened from, with no banner', async () => {
    revise.mockReturnValueOnce(
      throwError(() => problem(404, ApiProblemDetailsCode.Resource_not_found)),
    );
    await openRevise();

    await tap(save(), 'Save');
    await settleAfterBack();

    expect(url()).toBe(JOB_URL);
    expect(text(root())).not.toContain("Couldn't save");
  });

  it('with no rows Save is inactive, though revise ignores the changes', async () => {
    await openRevise();
    sheet().items.set([]);
    await settle();

    expect(isInactive(save())).toBe(true);
    expect(revise).not.toHaveBeenCalled();
  });

  it('shows no "asked:" block for a comment of only spaces', async () => {
    readInvoice.mockReturnValue(of(rejected({ customerComment: '   ' })));

    await openRevise();

    expect(text(root())).not.toContain('asked:');
  });

  it('a read that fails shows "Couldn\'t load…" with Try again', async () => {
    await harness.navigateByUrl(JOB_URL);
    await settle();
    await harness.navigateByUrl(INVOICE_URL);
    await settle();
    readInvoice.mockReturnValue(throwError(() => offline()));

    await TestBed.inject(Router).navigateByUrl(REVISE_URL);
    await settle();

    expect(text(root())).toContain("Couldn't load");
    expect(button('Try again')).not.toBeNull();
    expect(isInactive(save())).toBe(true);
  });

  it.each([InvoiceStatus.Pending, InvoiceStatus.Paid, InvoiceStatus.Canceled])(
    'a direct URL of an Invoice that is %s opens the Invoice screen in place of the form',
    async (status) => {
      readInvoice.mockReturnValue(of(rejected({ status })));

      await harness.navigateByUrl(REVISE_URL);
      await settle();
      await settleAfterBack();

      expect(url()).toBe(INVOICE_URL);
      expect(button('Save')).toBeNull();
      // A stale URL is no change made meanwhile (#634): no toast.
      expect(toast()).toBeNull();
    },
  );

  it('Edit on a Rejected Invoice goes to its screen (Pending is required)', async () => {
    await harness.navigateByUrl(EDIT_URL);
    await settle();
    await settleAfterBack();

    expect(url()).toBe(INVOICE_URL);
    expect(button('Save')).toBeNull();
    expect(update).not.toHaveBeenCalled();
  });
});
