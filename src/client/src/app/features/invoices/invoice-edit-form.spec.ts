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
  CatalogItemType,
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
import { DocumentLineItem } from '../../shared/documents/document-views';
import {
  CATALOG_ITEMS,
  ITEMS,
  JOB_ID,
  LINE_ITEMS,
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
import { CatalogItem } from '../../shared/items/catalog-item';
import { CatalogItemService } from '../../shared/items/catalog-item.service';
import { ItemPicker } from '../../shared/items/item-picker/item-picker';
import { VISIT_NOW, VisitNow } from '../../shared/time/visit-now';
import { Toast, ToastService } from '../../shared/ui/toast/toast.service';
import { JobService } from '../jobs/job.service';
import { JOBS_ROUTES } from '../jobs/jobs.routes';
import { InvoiceService } from './invoice.service';
import { INVOICES_ROUTES } from './invoices.routes';
import { InvoicesHost, headerBack, headerTitle } from './invoices.testing';

/*
 * The Edit invoice form (Design Note 5.7/5.8-T2; layouts `layouts/invoice-edit/`: `invoice_edit_form`,
 * `item_picker_edit`, `invoice_after_edit`, `invoice_delete_confirm`, `job_after_delete`) at
 * `/jobs/job-1/invoices/i-1/edit`: the shared document form in its Edit invoice mode, opened by Edit on the Invoice
 * screen over the Job screen, with the real header, the real Invoice and Job routes and the real screens behind it. The
 * form's calls are stubbed at `DocumentFormService`, the Invoice screen's at `InvoiceService` (both read the same
 * Invoice), the Job screen's at `JobService`. Found by role, accessible name and visible text only.
 *
 * Red by design until the build (5.7/5.8-T2, step 3).
 */

const NOW: VisitNow = { date: '2026-12-10', time: '09:00' };
const JOB_URL = `/jobs/${JOB_ID}`;
const INVOICE_URL = `${JOB_URL}/invoices/i-1`;
const EDIT_URL = `${INVOICE_URL}/edit`;
const LIST_URL = '/invoices';
const SAVE_ERROR = "Couldn't save. Check your signal and try again. Nothing you typed is lost.";
const DELETE_ERROR = "Couldn't delete. Check your signal and try again.";
const CHANGED_ELSEWHERE = 'This was changed on another device. Reload to see the latest.';
const TAB = { label: 'Jobs', icon: 'jobs', order: 2 };
/** The toast of an Invoice that left the Pending status while the form was open (#634, case 4). */
const CANT_CHANGE = { message: "This invoice can't be changed any more.", kind: 'changed' };

/** The Pending I-0001 of the layouts: created 12/08/2026, `ITEMS`, $282.43, version 3. */
function invoice(more: Partial<InvoiceResponse> = {}): InvoiceResponse {
  return { ...savedInvoice('i-1'), createdOn: '2026-12-08', version: 3, ...more };
}

/** The Job with its Invoice, as the Job screen reads it. */
function jobWithInvoice(): JobResponse {
  return estimateJob({
    invoice: {
      id: 'i-1',
      number: 'I-0001',
      status: InvoiceStatus.Pending,
      createdOn: '2026-12-08',
      subtotal: 275,
      total: 282.43,
      version: 3,
    },
  });
}

function offline(): unknown {
  return new SwaggerException('x', 0, '', {}, null);
}

function problem(status: number, code: ApiProblemDetailsCode): unknown {
  return { type: 't', title: 'x', status, code };
}

/** What the server sends for an Invoice that is not Pending: `400 validation.failed` with the code on `id`. */
function notPending(): unknown {
  return {
    type: 't',
    title: 'x',
    status: 400,
    code: ApiProblemDetailsCode.Validation_failed,
    errors: [{ field: 'id', code: ApiFieldErrorCode.Invoice_not_pending }],
  };
}

/** What the server sends for a Taxable item with no rate set up (5.2-T1, on `items`). */
function taxRateRequired(): unknown {
  return {
    type: 't',
    title: 'x',
    status: 400,
    code: ApiProblemDetailsCode.Validation_failed,
    errors: [{ field: 'items', code: ApiFieldErrorCode.Estimate_tax_rate_required }],
  };
}

describe('DocumentFormPage: the Edit invoice form', () => {
  let harness: RouterTestingHarness;
  let location: SpyLocation;
  let readInvoice: ReturnType<typeof vi.fn<(id: string) => Observable<InvoiceResponse>>>;
  let update: ReturnType<
    typeof vi.fn<
      (
        id: string,
        version: number,
        items: readonly LineItemRequest[],
      ) => Observable<InvoiceResponse>
    >
  >;
  let remove: ReturnType<typeof vi.fn<(id: string, version: number) => Observable<void>>>;
  let readProfile: ReturnType<typeof vi.fn<(id: string) => Observable<ProviderProfileResponse>>>;
  let readJob: ReturnType<typeof vi.fn<(id: string) => Observable<JobResponse>>>;
  let listItems: ReturnType<typeof vi.fn<() => Observable<CatalogItem[]>>>;
  let catalog: {
    list: typeof listItems;
    create: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
    get: ReturnType<typeof vi.fn>;
  };
  let user: WritableSignal<MeResponse | null>;

  const jobsRoutes: Routes = JOBS_ROUTES.map((route) =>
    route.path === '' ? { path: '', title: 'Jobs', component: OtherScreen } : route,
  );

  beforeEach(async () => {
    readInvoice = vi.fn(() => of(invoice()));
    update = vi.fn(() => of(invoice({ version: 4 })));
    remove = vi.fn(() => of(undefined));
    readProfile = vi.fn(() => of(companyProfile()));
    readJob = vi.fn(() => of(jobWithInvoice()));
    listItems = vi.fn(() => of([...CATALOG_ITEMS]));
    catalog = { list: listItems, create: vi.fn(), update: vi.fn(), delete: vi.fn(), get: vi.fn() };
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
            deleteInvoice: remove,
          },
        },
        { provide: InvoiceService, useValue: { get: readInvoice, generateLink: vi.fn() } },
        { provide: JobService, useValue: { get: readJob } },
        { provide: CatalogItemService, useValue: catalog },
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

  function button(name: string, scope: ParentNode = root()): HTMLElement | null {
    return controlsNamed(scope, name)[0] ?? null;
  }

  /** A button of the header by its visible word. */
  function headerAction(word: string): HTMLElement | null {
    return (
      [...root().querySelectorAll<HTMLElement>('app-screen-header button')].find(
        (candidate) => text(candidate) === word,
      ) ?? null
    );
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

  /**
   * The Job, its Invoice screen (opened with `returnTarget`, as the Job's row or the Invoices list does) and Edit in
   * the screen's header, as the Provider gets there.
   */
  async function openEdit(
    returnTarget: { label: string; url: string } = { label: 'Job', url: JOB_URL },
  ): Promise<void> {
    await harness.navigateByUrl(returnTarget.url);
    await settle();
    await TestBed.inject(Router).navigateByUrl(INVOICE_URL, { state: { returnTarget } });
    await settle();
    await tap(headerAction('Edit'), 'Edit in the header');
    expect(url()).toBe(EDIT_URL);
  }

  function sheet(): DocumentSheet {
    const found = harness.fixture.debugElement.query(By.directive(DocumentSheet));
    expect(found, 'the sheet on the form').not.toBeNull();
    return found.componentInstance as DocumentSheet;
  }

  /** Puts rows on the form straight through the sheet. */
  async function giveItems(items: readonly DocumentLineItem[]): Promise<void> {
    sheet().items.set(items);
    await settle();
  }

  /** Changes the rows through the sheet: the first row's quantity goes up by one. */
  async function changeQuantity(): Promise<void> {
    const [first, ...rest] = sheet().items();
    await giveItems([{ ...first, quantity: first.quantity + 1 }, ...rest]);
  }

  function save(): HTMLElement {
    const found = button('Save');
    expect(found, 'Save').not.toBeNull();
    return found!;
  }

  function total(label: string, amount: string): RegExp {
    return new RegExp(`${label}\\s*\\${amount}`);
  }

  /** The toast of the host, which stands in for the shell and outlives the form. */
  function toast(): Toast | null {
    const host = harness.fixture.debugElement.query(By.directive(InvoicesHost));
    return host.injector.get(ToastService).toast();
  }

  /** Makes the way back to the Invoice screen not happen, as a navigation that is cancelled. */
  function stallWayBack() {
    return vi
      .spyOn(
        harness.fixture.debugElement
          .query(By.directive(InvoicesHost))
          .injector.get(AppHistoryService),
        'backTo',
      )
      .mockResolvedValue(false);
  }

  describe('opening', () => {
    it('reads the Invoice and opens full screen with "‹ Invoice" (BUG-030), the title "Invoice I-0001", the number and created date, and the saved items', async () => {
      await openEdit();

      expect(readInvoice).toHaveBeenCalledWith('i-1');
      expect(readProfile).toHaveBeenCalled();
      expect(routeData()['fullScreen']).toBe(true);
      expect(headerBack(root(), 'Invoice')).not.toBeNull();
      expect(headerBack(root(), 'Job')).toBeNull();
      expect(headerTitle(root())).toBe('Invoice I-0001');
      const whole = text(root());
      expect(whole).toContain('Created 12/08/2026 · Due on receipt');
      expect(whole).not.toContain('Number and date after Save');
      expect(
        inOrder(
          whole,
          ITEMS.map((item) => item.name as string),
        ),
      ).toBe(true);
      expect(
        sheet()
          .items()
          .map((row) => row.quantity),
      ).toEqual(ITEMS.map((item) => item.quantity));
    });

    it('shows the saved totals with the tax line, Choose items, then Delete invoice under the totals, above Cancel and Save; Save inactive', async () => {
      await openEdit();

      const whole = text(root());
      expect(whole).toMatch(total('Subtotal', '$275.00'));
      expect(whole).toMatch(/Sales tax \(8\.25%\)\s*\$7\.43/);
      expect(
        inOrder(whole, ['Choose items', 'Total', '$282.43', 'Delete invoice', 'Cancel', 'Save']),
      ).toBe(true);
      expect(isInactive(save())).toBe(true);
    });

    it('gives each saved item its own local row id', async () => {
      await openEdit();

      const ids = sheet()
        .items()
        .map((row) => row.id);
      expect(ids).toHaveLength(ITEMS.length);
      expect(new Set(ids).size).toBe(ITEMS.length);
      expect(ids.every((id) => id !== '' && !id.startsWith('ii-'))).toBe(true);
    });

    it('the new Invoice form has no Delete', async () => {
      readJob.mockReturnValue(of(estimateJob()));
      await harness.navigateByUrl(JOB_URL);
      await settle();
      await harness.navigateByUrl(`${JOB_URL}/invoices/new`);
      await settle();

      expect(button('Cancel')).not.toBeNull();
      expect(button('Delete invoice')).toBeNull();
    });

    it.each([InvoiceStatus.Rejected, InvoiceStatus.Paid, InvoiceStatus.Canceled])(
      'a direct URL of the form of a %s Invoice opens the Invoice screen in place, with no Edit',
      async (status) => {
        readInvoice.mockReturnValue(of(invoice({ status })));

        await harness.navigateByUrl(EDIT_URL);
        await settle();
        await settleAfterBack();

        expect(url()).toBe(INVOICE_URL);
        expect(button('Save')).toBeNull();
        expect(headerAction('Edit')).toBeNull();
        // A stale URL is no change made meanwhile (#634): no toast.
        expect(toast()).toBeNull();
      },
    );

    // Review of #569: the form goes back to the Invoice's own entry, so it keeps its return target and history has no
    // second Invoice entry.
    it.each([InvoiceStatus.Paid, InvoiceStatus.Canceled])(
      'Edit from the Invoices list on an Invoice read as %s goes back to its screen with "‹ Invoices", and one Back reaches the list',
      async (status) => {
        await harness.navigateByUrl(LIST_URL);
        await settle();
        await TestBed.inject(Router).navigateByUrl(INVOICE_URL, {
          state: { returnTarget: { label: 'Invoices', url: LIST_URL } },
        });
        await settle();
        // Paid or canceled meanwhile: the form reads it so.
        readInvoice.mockReturnValue(of(invoice({ status })));

        await tap(headerAction('Edit'), 'Edit in the header');
        await settleAfterBack();

        expect(url()).toBe(INVOICE_URL);
        expect(button('Save')).toBeNull();
        expect(headerBack(root(), 'Invoices')).not.toBeNull();

        location.back();
        await settleAfterBack();

        expect(url()).toBe(LIST_URL);
      },
    );
  });

  it('a direct URL of the form of an Invoice deleted elsewhere (404) leaves for the Job, with no form and no "Couldn\'t load"', async () => {
    readInvoice.mockReturnValue(
      throwError(() => problem(404, ApiProblemDetailsCode.Resource_not_found)),
    );

    await harness.navigateByUrl(EDIT_URL);
    await settle();
    await settleAfterBack();

    expect(url()).toBe(JOB_URL);
    expect(button('Save')).toBeNull();
    expect(text(root())).not.toContain("Couldn't load");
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

    it('− / + change the quantity and × removes a line; the totals follow and Save turns active', async () => {
      await openEdit();

      await tap(button('Increase quantity of Hedge trimming'), '+');
      expect(text(root())).toMatch(total('Subtotal', '$395.00'));
      expect(isInactive(save())).toBe(false);
      await tap(button('Decrease quantity of Hedge trimming'), '−');
      expect(isInactive(save())).toBe(true);
      await tap(button('Remove Lawn mowing and edging'), '×');

      expect(text(root())).toMatch(total('Subtotal', '$210.00'));
      expect(text(root())).not.toContain('Lawn mowing and edging');
      expect(isInactive(save())).toBe(false);
    });

    it('at 20 lines Choose items is inactive and says "An invoice can have up to 20 items."', async () => {
      await openEdit();

      await giveItems(
        Array.from({ length: 20 }, (_, index) => ({ ...LINE_ITEMS[0], id: `r-${index}` })),
      );

      expect(isInactive(button('Choose items')!)).toBe(true);
      expect(text(root())).toContain('An invoice can have up to 20 items.');
    });

    it('Save is active with at least one line, and inactive when every line is removed', async () => {
      await openEdit();
      await giveItems([LINE_ITEMS[2]]);
      expect(isInactive(save())).toBe(false);

      await giveItems([]);

      expect(isInactive(save())).toBe(true);
    });

    it('in the Item picker the items already on the Invoice are grey and cannot be selected; the others can', async () => {
      await openEdit();

      await tap(button('Choose items'), 'Choose items');

      expect(listItems).toHaveBeenCalledOnce();
      for (const item of ITEMS) {
        const row = pickerRow(item.name as string);
        expect(row.getAttribute('aria-disabled'), item.name as string).toBe('true');
        row.click();
        await settle();
        expect(row.getAttribute('aria-checked'), item.name as string).not.toBe('true');
      }
      const other = pickerRow('Supply line');
      expect(other.getAttribute('aria-disabled')).not.toBe('true');
      await tap(other, 'Supply line');
      expect(other.getAttribute('aria-checked')).toBe('true');
    });

    it('× on a line makes its item available again in the picker', async () => {
      await openEdit();
      await tap(button('Remove Hedge trimming'), '×');

      await tap(button('Choose items'), 'Choose items');

      expect(pickerRow('Hedge trimming').getAttribute('aria-disabled')).not.toBe('true');
      expect(pickerRow('Mulch, 2 cubic yards').getAttribute('aria-disabled')).toBe('true');
    });

    it("the picker's Save adds each selected item as a new line after the saved ones", async () => {
      await openEdit();
      await tap(button('Choose items'), 'Choose items');

      await tap(pickerRow('Supply line'), 'Supply line');
      await tap(button('Save', picker()!), 'Save in the picker');

      expect(picker()).toBeNull();
      const names = sheet()
        .items()
        .map((row) => row.name);
      expect(names).toEqual([...ITEMS.map((item) => item.name), 'Supply line']);
      expect(text(root())).toMatch(total('Subtotal', '$289.00'));
      expect(isInactive(save())).toBe(false);
    });

    it('an item from Add new item (ticked or not) becomes a line; My Items never changes from the form', async () => {
      await openEdit();
      await tap(button('Choose items'), 'Choose items');
      const itemPicker = harness.fixture.debugElement.query(By.directive(ItemPicker));
      expect(itemPicker, 'the Item picker').not.toBeNull();

      // What the picker gives back after Add new item: the same name with another price is fine.
      (itemPicker.componentInstance as ItemPicker).done.emit({
        kind: 'added',
        items: [
          {
            id: 'c-new',
            name: 'Hedge trimming',
            unitPrice: 150,
            type: CatalogItemType.Service,
            taxStatus: 'NotTaxable',
          },
        ],
      } as never);
      await settle();
      await tap(button('Remove Lawn mowing and edging'), '×');
      await tap(save(), 'Save');

      const [, , sent] = update.mock.calls[0];
      expect(sent.map((item) => [item.name, item.unitPrice])).toEqual([
        ['Hedge trimming', 120],
        ['Mulch, 2 cubic yards', 90],
        ['Hedge trimming', 150],
      ]);
      expect(catalog.update).not.toHaveBeenCalled();
      expect(catalog.delete).not.toHaveBeenCalled();
    });
  });

  // #634 (case 5, BUG-021 for the Invoice): the server copies the current tax on each edit, so a new rate is a change.
  describe('a tax rate changed in Settings since the Invoice was saved', () => {
    it('makes Save active with no row changed, shows the new rate, and Save sends the items', async () => {
      readProfile.mockReturnValue(of(companyProfile({ taxRate: 10 })));
      await openEdit();

      expect(text(root())).toContain('Sales tax (10%)');
      expect(isInactive(save())).toBe(false);

      await tap(save(), 'Save');
      await settleAfterBack();

      expect(update).toHaveBeenCalledOnce();
      const [id, version, items] = update.mock.calls[0];
      expect(id).toBe('i-1');
      expect(version).toBe(3);
      expect(items).toHaveLength(ITEMS.length);
      expect(url()).toBe(INVOICE_URL);
    });

    it('counts as a change: Cancel asks "Discard changes?" and Discard sends nothing', async () => {
      readProfile.mockReturnValue(of(companyProfile({ taxRate: 10 })));
      await openEdit();

      await tap(button('Cancel'), 'Cancel');
      const discard = dialog('Discard changes?');
      expect(discard).not.toBeNull();
      await tap(button('Discard', discard!), 'Discard');
      await settleAfterBack();

      expect(url()).toBe(INVOICE_URL);
      expect(update).not.toHaveBeenCalled();
    });

    it('counts a changed tax name the same way', async () => {
      readProfile.mockReturnValue(of(companyProfile({ taxName: 'State tax' })));
      await openEdit();

      expect(isInactive(save())).toBe(false);
    });

    it('a rate of 0 is no change: Save stays inactive and Cancel closes at once', async () => {
      readProfile.mockReturnValue(of(companyProfile({ taxName: undefined, taxRate: 0 })));
      await openEdit();

      expect(isInactive(save())).toBe(true);
      await tap(button('Cancel'), 'Cancel');
      await settleAfterBack();

      expect(dialog('Discard changes?')).toBeNull();
      expect(url()).toBe(INVOICE_URL);
    });
  });

  describe('Save', () => {
    it('sends one PUT with the items and the version as read, then the Invoice screen reads again: the new values, the same number and created date', async () => {
      await openEdit();
      await changeQuantity();
      const reads = readInvoice.mock.calls.length;
      readInvoice.mockReturnValue(
        of(
          invoice({
            version: 4,
            subtotal: 340,
            tax: 7.43,
            total: 347.43,
            items: invoice().items.map((item, index) =>
              index === 0 ? { ...item, quantity: 2 } : item,
            ),
          }),
        ),
      );

      await tap(save(), 'Save');
      await settleAfterBack();

      expect(update).toHaveBeenCalledOnce();
      const [id, version, items] = update.mock.calls[0];
      expect(id).toBe('i-1');
      expect(version).toBe(3);
      expect(items[0].quantity).toBe(2);
      expect(items.every((item) => !('id' in item))).toBe(true);
      expect(url()).toBe(INVOICE_URL);
      expect(readInvoice.mock.calls.length).toBeGreaterThan(reads);
      const whole = text(root());
      expect(whole).toContain('Invoice I-0001');
      expect(whole).toContain('Created 12/08/2026');
      expect(whole).toContain('Pending');
      expect(whole).toContain('$347.43');
      expect(headerAction('Edit')).not.toBeNull();
    });

    it("the Invoice screen after Save shows the server's tax, not the form's", async () => {
      await openEdit();
      await changeQuantity();
      readInvoice.mockReturnValue(
        of(invoice({ version: 4, taxRate: 9, tax: 8.1, subtotal: 340, total: 348.1 })),
      );

      await tap(save(), 'Save');
      await settleAfterBack();

      expect(text(root())).toMatch(/Sales tax \(9%\)\s*\$8\.10/);
      expect(text(root())).toContain('$348.10');
    });

    it('a second tap while the PUT is on its way sends nothing', async () => {
      await openEdit();
      await changeQuantity();

      save().click();
      save().click();
      await settle();
      await settleAfterBack();

      expect(update).toHaveBeenCalledOnce();
    });

    it('a Taxable item and no tax rate sends nothing and opens "Set up tax rate"', async () => {
      readProfile.mockReturnValue(of(companyProfile({ taxRate: 0 })));
      await openEdit();
      await changeQuantity();

      await tap(save(), 'Save');

      expect(update).not.toHaveBeenCalled();
      expect(dialog('Set up tax rate')).not.toBeNull();
    });

    it("the server's estimate.tax_rate_required opens the same pop-up, with no banner", async () => {
      update.mockReturnValueOnce(throwError(() => taxRateRequired()));
      await openEdit();
      await changeQuantity();

      await tap(save(), 'Save');

      expect(dialog('Set up tax rate')).not.toBeNull();
      expect(text(root())).not.toContain("Couldn't save");
      expect(url()).toBe(EDIT_URL);
    });

    it('with no signal shows "Couldn\'t save…" with Try again and the values stay; Try again sends again', async () => {
      update.mockReturnValueOnce(throwError(() => offline()));
      await openEdit();
      await changeQuantity();

      await tap(save(), 'Save');

      expect(text(root())).toContain(SAVE_ERROR);
      expect(url()).toBe(EDIT_URL);
      expect(sheet().items()[0].quantity).toBe(2);
      await tap(button('Try again'), 'Try again');
      await settleAfterBack();

      expect(update).toHaveBeenCalledTimes(2);
      expect(url()).toBe(INVOICE_URL);
    });

    it('a 409 shows the conflict banner; Reload reads the Invoice again and drops the typed changes', async () => {
      update.mockReturnValueOnce(
        throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
      );
      await openEdit();
      await changeQuantity();
      await tap(save(), 'Save');
      expect(text(root())).toContain(CHANGED_ELSEWHERE);
      const reads = readInvoice.mock.calls.length;

      await tap(button('Reload'), 'Reload');

      expect(readInvoice.mock.calls.length).toBeGreaterThan(reads);
      expect(text(root())).not.toContain(CHANGED_ELSEWHERE);
      expect(isInactive(save())).toBe(true);
      expect(url()).toBe(EDIT_URL);
    });

    // #634 (case 4): Reload of an Invoice that left Pending says why the form closed.
    it('a 409 and Reload of an Invoice that is not Pending any more goes back to the Invoice screen with the toast "This invoice can\'t be changed any more."', async () => {
      update.mockReturnValueOnce(
        throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
      );
      await openEdit();
      await changeQuantity();
      await tap(save(), 'Save');
      readInvoice.mockReturnValue(of(invoice({ status: InvoiceStatus.Paid })));

      await tap(button('Reload'), 'Reload');
      await settleAfterBack();

      expect(url()).toBe(INVOICE_URL);
      expect(headerAction('Edit')).toBeNull();
      expect(toast()).toMatchObject(CANT_CHANGE);
    });

    it('a 409 and Reload of an Invoice that is not Pending any more shows no toast while the way back does not happen, and the form stays', async () => {
      update.mockReturnValueOnce(
        throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
      );
      await openEdit();
      await changeQuantity();
      await tap(save(), 'Save');
      readInvoice.mockReturnValue(of(invoice({ status: InvoiceStatus.Paid })));
      const backTo = stallWayBack();

      try {
        await tap(button('Reload'), 'Reload');
        await settleAfterBack();

        expect(backTo).toHaveBeenCalled();
        expect(url()).toBe(EDIT_URL);
        expect(toast()).toBeNull();
        expect(button('Reload')).not.toBeNull();
      } finally {
        backTo.mockRestore();
      }
    });

    // #634: paying, rejecting, Paid in cash or a cancel raise the version, so the Save gets a 409 before the status check.
    it('a 409 when the Invoice is no longer Pending goes straight to the Invoice screen with the toast "This invoice can\'t be changed any more.", with no banner', async () => {
      update.mockReturnValueOnce(
        throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
      );
      await openEdit();
      await changeQuantity();
      readInvoice.mockReturnValue(of(invoice({ status: InvoiceStatus.Paid })));

      await tap(save(), 'Save');
      await settleAfterBack();

      expect(url()).toBe(INVOICE_URL);
      expect(text(root())).not.toContain(CHANGED_ELSEWHERE);
      expect(toast()).toMatchObject(CANT_CHANGE);
    });

    it('a 404 (deleted elsewhere) leaves for where the Invoice was opened from, with no banner', async () => {
      update.mockReturnValueOnce(
        throwError(() => problem(404, ApiProblemDetailsCode.Resource_not_found)),
      );
      await openEdit();
      await changeQuantity();
      readJob.mockReturnValue(of(estimateJob()));

      await tap(save(), 'Save');
      await settleAfterBack();

      expect(url()).toBe(JOB_URL);
      expect(text(root())).not.toContain("Couldn't save");
      expect(toast()).toBeNull();
    });

    it('opened from the Invoices list, Save returns to the Invoice screen, which keeps "‹ Invoices"', async () => {
      await openEdit({ label: 'Invoices', url: LIST_URL });
      await changeQuantity();

      await tap(save(), 'Save');
      await settleAfterBack();

      expect(url()).toBe(INVOICE_URL);
      expect(headerBack(root(), 'Invoices')).not.toBeNull();
    });

    // Changed in #634 (case 4): the toast says why the form closed.
    it('invoice.not_pending closes the form, and the Invoice reads again, now without Edit and with no banner, with the toast "This invoice can\'t be changed any more."', async () => {
      update.mockReturnValueOnce(throwError(() => notPending()));
      await openEdit();
      await changeQuantity();
      readInvoice.mockReturnValue(of(invoice({ status: InvoiceStatus.Paid })));

      await tap(save(), 'Save');
      await settleAfterBack();

      expect(url()).toBe(INVOICE_URL);
      expect(headerAction('Edit')).toBeNull();
      expect(text(root())).not.toContain("Couldn't save");
      expect(update).toHaveBeenCalledOnce();
      expect(toast()).toMatchObject(CANT_CHANGE);
    });

    it('invoice.not_pending shows no toast while the way back does not happen, and the form works again', async () => {
      update.mockReturnValueOnce(throwError(() => notPending()));
      await openEdit();
      await changeQuantity();
      const backTo = stallWayBack();

      try {
        await tap(save(), 'Save');
        await settleAfterBack();

        expect(backTo).toHaveBeenCalled();
        expect(url()).toBe(EDIT_URL);
        expect(toast()).toBeNull();
        expect(isInactive(save())).toBe(false);
      } finally {
        backTo.mockRestore();
      }
    });
  });

  describe('closing', () => {
    it('with no changes, Cancel, "‹ Invoice" and Back close at once, to the Invoice screen, with no dialog', async () => {
      for (const close of ['Cancel', '‹ Invoice', 'Back'] as const) {
        await openEdit();

        if (close === 'Cancel') {
          await tap(button('Cancel'), 'Cancel');
        } else if (close === '‹ Invoice') {
          await tap(headerBack(root(), 'Invoice'), '‹ Invoice');
        } else {
          location.back();
        }
        await settleAfterBack();

        expect(dialog('Discard changes?'), close).toBeNull();
        expect(url(), close).not.toBe(EDIT_URL);
      }
      expect(update).not.toHaveBeenCalled();
    });

    it('opened from the Invoices list, Cancel returns to the Invoice screen, which keeps "‹ Invoices"', async () => {
      await openEdit({ label: 'Invoices', url: LIST_URL });

      await tap(button('Cancel'), 'Cancel');
      await settleAfterBack();

      expect(url()).toBe(INVOICE_URL);
      expect(headerBack(root(), 'Invoices')).not.toBeNull();
    });

    it('with changes, Cancel asks "Discard changes?" with Keep editing first; Keep editing stays, Discard closes and sends nothing', async () => {
      await openEdit();
      await changeQuantity();

      await tap(button('Cancel'), 'Cancel');
      const discard = dialog('Discard changes?');
      expect(discard).not.toBeNull();
      expect(
        [...discard!.querySelectorAll('button')].map((candidate) => accessibleName(candidate)),
      ).toEqual(['Keep editing', 'Discard']);
      await tap(button('Keep editing', discard!), 'Keep editing');
      expect(url()).toBe(EDIT_URL);

      await tap(button('Cancel'), 'Cancel');
      await tap(button('Discard', dialog('Discard changes?')!), 'Discard');
      await settleAfterBack();

      expect(url()).toBe(INVOICE_URL);
      expect(update).not.toHaveBeenCalled();
    });

    it('with changes, "‹ Invoice" and Back ask "Discard changes?" and stay on the form', async () => {
      await openEdit();
      await changeQuantity();

      await tap(headerBack(root(), 'Invoice'), '‹ Invoice');
      expect(dialog('Discard changes?')).not.toBeNull();
      await tap(button('Keep editing', dialog('Discard changes?')!), 'Keep editing');

      location.back();
      await settleAfterBack();

      expect(dialog('Discard changes?')).not.toBeNull();
      expect(url()).toBe(EDIT_URL);
    });
  });

  describe('Delete', () => {
    async function openDelete(returnTarget?: { label: string; url: string }): Promise<HTMLElement> {
      await openEdit(returnTarget);
      await tap(button('Delete invoice'), 'Delete invoice');
      const confirm = dialog('Delete this invoice?');
      expect(confirm).not.toBeNull();
      return confirm!;
    }

    it('opens "Delete this invoice?" with Keep first and in focus, Delete under it; Keep sends nothing', async () => {
      const confirm = await openDelete();

      expect(
        [...confirm.querySelectorAll('button')].map((control) => accessibleName(control)),
      ).toEqual(['Keep', 'Delete']);
      expect(document.activeElement && accessibleName(document.activeElement as HTMLElement)).toBe(
        'Keep',
      );

      await tap(button('Keep', confirm), 'Keep');

      expect(remove).not.toHaveBeenCalled();
      expect(dialog('Delete this invoice?')).toBeNull();
      expect(url()).toBe(EDIT_URL);
    });

    it('Delete sends DELETE with the version once and goes back to the Job, which reads again and shows "No invoice yet.", with no toast', async () => {
      const confirm = await openDelete();
      readJob.mockReturnValue(of(estimateJob()));

      await tap(button('Delete', confirm), 'Delete');
      await settleAfterBack();

      expect(remove).toHaveBeenCalledExactlyOnceWith('i-1', 3);
      expect(url()).toBe(JOB_URL);
      expect(text(root())).toContain('No invoice yet.');
      expect(text(root())).not.toContain('deleted');
      location.back();
      await settleAfterBack();
      expect(url()).not.toContain('/invoices/');
    });

    it('opened from the Invoices list, Delete goes back to the list', async () => {
      const confirm = await openDelete({ label: 'Invoices', url: LIST_URL });

      await tap(button('Delete', confirm), 'Delete');
      await settleAfterBack();

      expect(remove).toHaveBeenCalledExactlyOnceWith('i-1', 3);
      expect(url()).toBe(LIST_URL);
    });

    it('a 404 counts as deleted', async () => {
      remove.mockReturnValueOnce(
        throwError(() => problem(404, ApiProblemDetailsCode.Resource_not_found)),
      );
      const confirm = await openDelete();

      await tap(button('Delete', confirm), 'Delete');
      await settleAfterBack();

      expect(url()).toBe(JOB_URL);
    });

    it('with no signal shows "Couldn\'t delete…" with Try again, which sends again', async () => {
      remove.mockReturnValueOnce(throwError(() => offline()));
      const confirm = await openDelete();

      await tap(button('Delete', confirm), 'Delete');

      expect(text(root())).toContain(DELETE_ERROR);
      expect(dialog('Delete this invoice?')).toBeNull();
      expect(url()).toBe(EDIT_URL);

      await tap(button('Try again'), 'Try again');
      await settleAfterBack();

      expect(remove).toHaveBeenCalledTimes(2);
      expect(url()).toBe(JOB_URL);
    });

    // Changed in #634 (case 4): a Delete refused for the status says why; a plain 409 (changed elsewhere) does not.
    it.each([
      ['a 409', () => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere), null],
      ['invoice.not_pending', notPending, CANT_CHANGE],
    ])(
      '%s returns to the Invoice screen, which reads again, with no banner and the toast %o',
      async (_, refusal, expectedToast) => {
        remove.mockReturnValueOnce(throwError(refusal));
        const confirm = await openDelete();
        const reads = readInvoice.mock.calls.length;

        await tap(button('Delete', confirm), 'Delete');
        await settleAfterBack();

        expect(url()).toBe(INVOICE_URL);
        expect(readInvoice.mock.calls.length).toBeGreaterThan(reads);
        expect(text(root())).not.toContain(DELETE_ERROR);
        expect(toast()).toEqual(expectedToast ? expect.objectContaining(expectedToast) : null);
      },
    );

    it('invoice.not_pending whose way back does not happen closes the dialog with no toast, and the form works again', async () => {
      remove.mockReturnValueOnce(throwError(() => notPending()));
      const confirm = await openDelete();
      const backTo = stallWayBack();

      try {
        await tap(button('Delete', confirm), 'Delete');
        await settleAfterBack();

        expect(backTo).toHaveBeenCalled();
        expect(url()).toBe(EDIT_URL);
        expect(toast()).toBeNull();
        expect(dialog('Delete this invoice?')).toBeNull();
        expect(button('Delete invoice')).not.toBeNull();
      } finally {
        backTo.mockRestore();
      }
    });
  });
});
