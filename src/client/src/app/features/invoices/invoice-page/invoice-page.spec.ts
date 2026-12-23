import { provideLocationMocks } from '@angular/common/testing';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, of, throwError } from 'rxjs';
import {
  InvoiceResponse,
  InvoiceStatus,
  SwaggerException,
} from '../../../api/generated/api-client';
import { ScreenHeaderService } from '../../../layout/provider-shell/screen-header/screen-header.service';
import { headerBell } from '../../../layout/provider-shell/screen-header/screen-header.testing';
import { ClipboardService } from '../../../shared/clipboard/clipboard.service';
import {
  JOB_ID,
  JOB_TITLE,
  NO_COMPANY,
  NO_COMPANY_HINT,
  OtherScreen,
  TAX_LINE,
  accessibleName,
  controlsNamed,
  inOrder,
  savedInvoice,
  sheetStart,
  text,
} from '../../../shared/documents/documents.testing';
import { returnStateOf } from '../../../shared/history/return-target';
import { InvoiceService } from '../invoice.service';
import { INVOICES_ROUTES } from '../invoices.routes';
import { InvoicesHost, headerBack, headerTitle } from '../invoices.testing';

/*
 * The saved Invoice (Design Note 5.3-T2, decision 6 and tests, step 2; layouts `layouts/invoice-screen/`) at
 * `/jobs/job-1/invoices/i-1`, opened directly, with the real screen header. The server is stubbed at
 * `InvoiceService.get`; the Job screen is a placeholder. Found by role, accessible name and visible text only. The link
 * and Paid in cash are in `invoice-page-link.spec.ts`.
 *
 * Red by design until the build (5.3-T2, step 3).
 */

const INVOICE_URL = `/jobs/${JOB_ID}/invoices/i-1`;
const EDIT_URL = `${INVOICE_URL}/edit`;
const LOAD_ERROR = "Couldn't load. Check your signal and try again.";
const TAB = { label: 'Jobs', icon: 'jobs', order: 2 };

/** A button of the header by its visible word. */
function headerAction(scope: ParentNode, word: string): HTMLElement | null {
  return (
    [...scope.querySelectorAll<HTMLElement>('app-screen-header button')].find(
      (candidate) => text(candidate) === word,
    ) ?? null
  );
}

describe('InvoicePage', () => {
  let harness: RouterTestingHarness;
  let get: ReturnType<typeof vi.fn<(id: string) => Observable<InvoiceResponse>>>;
  let generateLink: ReturnType<typeof vi.fn<(id: string) => Observable<InvoiceResponse>>>;

  beforeEach(async () => {
    get = vi.fn((id: string) => of(savedInvoice(id)));
    generateLink = vi.fn((id: string) => of(savedInvoice(id)));
    TestBed.configureTestingModule({
      providers: [
        provideLocationMocks(),
        provideRouter([
          {
            path: '',
            component: InvoicesHost,
            children: [
              { path: 'jobs/:jobId/invoices', data: { tab: TAB }, children: INVOICES_ROUTES },
              { path: 'jobs/:id', title: 'Job', component: OtherScreen },
              { path: 'invoices', title: 'Invoices', component: OtherScreen },
            ],
          },
        ]),
        { provide: InvoiceService, useValue: { get, generateLink } },
        { provide: ClipboardService, useValue: { copy: vi.fn(() => Promise.resolve(true)) } },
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

  async function open(state?: Record<string, unknown>): Promise<void> {
    if (state) {
      await harness.navigateByUrl(`/jobs/${JOB_ID}`);
      await TestBed.inject(Router).navigateByUrl(INVOICE_URL, { state });
    } else {
      await harness.navigateByUrl(INVOICE_URL);
    }
    await settle();
  }

  async function tap(control: HTMLElement | null | undefined, name: string): Promise<void> {
    expect(control, name).toBeTruthy();
    control!.click();
    await settle();
  }

  it('reads the Invoice once, shows "‹ Job" and "Invoice I-0001" with no bell, and "‹ Job" opens the Job', async () => {
    await open();

    expect(get).toHaveBeenCalledExactlyOnceWith('i-1');
    expect(headerTitle(root())).toBe('Invoice I-0001');
    expect(TestBed.inject(Title).getTitle()).toBe('Invoice');
    expect(headerBell(root())).toBeNull();

    await tap(headerBack(root(), 'Job'), '‹ Job');

    expect(TestBed.inject(Router).url).toBe(`/jobs/${JOB_ID}`);
  });

  it('shows Pending, then the company, the number, "Created … · Due on receipt", the Job title, the For card, the items and the totals', async () => {
    await open();

    const whole = text(root());
    const order = [
      'Pending',
      'Green Lawn Care',
      '(555) 014-2290',
      '(555) 014-7731',
      '77 Birch Road, Springfield, IL 62704',
      'Invoice I-0001',
      'Created 12/10/2026 · Due on receipt',
      JOB_TITLE,
      'For',
      'Maple Grove Townhomes',
      '418 Cedar Lane, Springfield, IL 62704',
      '(555) 013-4472',
      'Items',
      'Lawn mowing and edging',
      '$65.00 × 1',
      'Not taxable',
      'Hedge trimming',
      '$120.00 × 1',
      'Mulch, 2 cubic yards',
      '$90.00 × 1',
      'Taxable',
      'Subtotal',
      'Total',
    ];
    expect(inOrder(whole, order), `in this order: ${order.join(' | ')}\nshown: ${whole}`).toBe(
      true,
    );
    expect(whole).toMatch(/Subtotal\s*\$275\.00/);
    expect(whole).toMatch(/Sales tax \(8\.25%\)\s*\$7\.43/);
    expect(whole).toMatch(/Total\s*\$282\.43/);
    expect(whole).not.toContain('Estimate');
    expect(whole).not.toContain('Number and date after Save');
  });

  // Added in BUG-065 (Design Note BUG-065): no Document header until the Company profile is saved.
  it('with no business name and no logo starts the sheet with "Invoice I-0001": no header and no hint', async () => {
    get.mockReturnValue(of({ ...savedInvoice(), company: NO_COMPANY }));
    await open();

    expect(text(sheetStart(root())!)).toBe('Invoice I-0001');
    expect(text(root())).not.toContain(NO_COMPANY_HINT);
  });

  it('puts the status chip above the sheet, not inside it', async () => {
    await open();

    const sheet = root().querySelector('app-document-sheet');
    const chip = root().querySelector('app-status-chip');
    expect(sheet, 'the sheet').not.toBeNull();
    expect(chip && text(chip)).toBe('Pending');
    expect(sheet!.querySelector('app-status-chip'), 'no chip inside the sheet').toBeNull();
    expect(
      chip!.compareDocumentPosition(sheet!) & Node.DOCUMENT_POSITION_FOLLOWING,
      'the chip comes before the sheet',
    ).toBeTruthy();
  });

  it('names each badge Service or Material, S and M', async () => {
    await open();

    const badges = [...root().querySelectorAll<HTMLElement>('app-document-line [role="img"]')];
    expect(badges.map((badge) => [text(badge), accessibleName(badge)])).toEqual([
      ['S', 'Service'],
      ['S', 'Service'],
      ['M', 'Material'],
    ]);
  });

  it('shows the logo when there is one, else the initials of the business', async () => {
    get.mockReturnValue(
      of({
        ...savedInvoice(),
        company: { ...savedInvoice().company, logoUrl: 'https://blob.example.com/logos/1.png' },
      }),
    );
    await open();

    expect(root().querySelector<HTMLImageElement>('app-document-sheet img')?.src).toBe(
      'https://blob.example.com/logos/1.png',
    );

    get.mockReturnValue(of(savedInvoice()));
    await harness.navigateByUrl(`/jobs/${JOB_ID}`);
    await open();

    expect(root().querySelector('app-document-sheet img')).toBeNull();
    expect(text(root().querySelector('app-document-sheet')!)).toContain('GL');
  });

  it('shows Subtotal and Total with no tax line for an Invoice with no tax', async () => {
    get.mockReturnValue(
      of({ ...savedInvoice(), taxName: undefined, taxRate: undefined, tax: undefined, total: 275 }),
    );
    await open();

    const whole = text(root());
    expect(whole).toContain('Invoice I-0001');
    expect(whole).toMatch(/Total\s*\$275\.00/);
    expect(whole).not.toMatch(TAX_LINE);
  });

  it('is read-only: no Cancel, Save, Choose items or text box', async () => {
    await open();

    expect(text(root())).toContain('Invoice I-0001');
    for (const name of ['Cancel', 'Save', 'Choose items']) {
      expect(controlsNamed(root(), name), name).toHaveLength(0);
    }
    expect(root().querySelectorAll('input, textarea, select, [role="textbox"]')).toHaveLength(0);
  });

  // The form it opens (the shared document form, 5.7/5.8-T2) is tested in invoice-edit-form.spec.ts, from this Edit.
  it('a Pending Invoice has Edit on the right of the header, which opens the edit form as a new entry with the return target', async () => {
    await open();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);

    await tap(headerAction(root(), 'Edit'), 'Edit');

    expect(navigate).toHaveBeenCalledWith(EDIT_URL, {
      state: { returnTarget: { label: 'Job', url: `/jobs/${JOB_ID}` } },
    });
  });

  it('a second tap on Edit while the first one is opening does not open the form twice', async () => {
    await open();
    let finish: (done: boolean) => void = () => undefined;
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockReturnValue(
      new Promise<boolean>((resolve) => {
        finish = resolve;
      }),
    );

    await tap(headerAction(root(), 'Edit'), 'Edit');
    await tap(headerAction(root(), 'Edit'), 'Edit');
    finish(true);

    expect(navigate).toHaveBeenCalledOnce();
  });

  it.each([InvoiceStatus.Rejected, InvoiceStatus.Paid, InvoiceStatus.Canceled])(
    'a %s Invoice has no Edit',
    async (status) => {
      get.mockReturnValue(of({ ...savedInvoice(), status }));

      await open();

      expect(text(root())).toContain('Invoice I-0001');
      expect(headerAction(root(), 'Edit')).toBeNull();
    },
  );

  it('opened from another list shows "‹ Invoices" on a row of its own, and passes it on to Edit', async () => {
    const target = { label: 'Invoices', url: '/invoices' };
    await open(returnStateOf(target) as Record<string, unknown>);

    expect(headerTitle(root())).toBe('Invoice I-0001');
    expect(headerBack(root(), 'Job')).toBeNull();
    expect(headerBack(root(), 'Invoices')).not.toBeNull();
    expect(root().querySelector('app-screen-header .bar.stacked')).not.toBeNull();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);

    await tap(headerAction(root(), 'Edit'), 'Edit');

    expect(navigate).toHaveBeenCalledWith(EDIT_URL, { state: { returnTarget: target } });
  });

  it('when the Invoice cannot be read shows "Couldn\'t load…" with Try again, which reads it again', async () => {
    get.mockReturnValueOnce(throwError(() => new SwaggerException('x', 0, '', {}, null)));

    await open();

    expect(text(root())).toContain(LOAD_ERROR);
    expect(text(root())).not.toContain('Invoice I-0001');

    await tap(controlsNamed(root(), 'Try again')[0], 'Try again');

    expect(get).toHaveBeenCalledTimes(2);
    expect(text(root())).toContain('Invoice I-0001');
  });

  it("another Provider's Invoice (404) shows the load error, not an empty sheet", async () => {
    get.mockReturnValue(throwError(() => new SwaggerException('x', 404, '', {}, null)));

    await open();

    expect(text(root())).toContain(LOAD_ERROR);
    expect(root().querySelector('app-document-sheet')).toBeNull();
  });

  it("gives the header back on leaving: the bell returns and the title is the next screen's", async () => {
    await open();
    expect(headerBell(root())).toBeNull();

    await harness.navigateByUrl('/invoices');
    await settle();

    expect(headerBell(root())).not.toBeNull();
    expect(headerTitle(root())).toBe('Invoices');
    expect(headerBack(root(), 'Job')).toBeNull();
  });

  // Added in 5.5-T2 (Design Note 5.5-T2, decision 4): opened from the Invoices tab of Estimates & Invoices.
  it('from the Invoices list shows "‹ Invoices" on a row of its own and asks the tab bar for More', async () => {
    const header = TestBed.inject(ScreenHeaderService);
    await open(
      returnStateOf({ label: 'Invoices', url: '/more/estimates-and-invoices?q=duct&tab=invoices' }),
    );

    expect(headerBack(root(), 'Invoices')).not.toBeNull();
    expect(root().querySelector('app-screen-header .bar.stacked')).not.toBeNull();
    expect(header.activeTab()).toBe('more');
  });

  // Added in the 5.5-T2 review (finding V1): the More override goes with the screen.
  it('forgets the More override when the Provider leaves an Invoice opened from the list', async () => {
    const header = TestBed.inject(ScreenHeaderService);
    await open(
      returnStateOf({ label: 'Invoices', url: '/more/estimates-and-invoices?tab=invoices' }),
    );
    expect(header.activeTab()).toBe('more');

    await harness.navigateByUrl('/invoices');
    await settle();

    expect(header.activeTab()).toBeNull();
  });

  it('from the Job shows "‹ Job" on the title\'s row and no tab override', async () => {
    const header = TestBed.inject(ScreenHeaderService);
    await open(returnStateOf({ label: 'Job', url: '/jobs/job-1' }));

    expect(headerBack(root(), 'Job')).not.toBeNull();
    expect(root().querySelector('app-screen-header .bar.stacked')).toBeNull();
    expect(header.activeTab()).toBeNull();
  });
});
