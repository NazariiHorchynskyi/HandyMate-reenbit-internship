import { provideLocationMocks } from '@angular/common/testing';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { headerBell } from '../../../layout/provider-shell/screen-header/screen-header.testing';
import { ClipboardService } from '../../../shared/clipboard/clipboard.service';
import {
  JOB_ID,
  OtherScreen,
  savedInvoice,
  text,
} from '../../../shared/documents/documents.testing';
import { returnStateOf } from '../../../shared/history/return-target';
import { InvoiceService } from '../invoice.service';
import { INVOICES_ROUTES } from '../invoices.routes';
import { InvoicesHost, headerBack, headerTitle } from '../invoices.testing';

/*
 * The Edit invoice stub (Design Note 5.3-T2, decision 5) at `/jobs/job-1/invoices/i-1/edit`, with the real screen
 * header: "Edit invoice", "‹ Invoice" back to the Invoice screen, which keeps the return target it was opened with, and
 * no body until Story 5.7.
 *
 * Red by design until the build (5.3-T2, step 3).
 */

const INVOICE_URL = `/jobs/${JOB_ID}/invoices/i-1`;
const EDIT_URL = `${INVOICE_URL}/edit`;
const TAB = { label: 'Jobs', icon: 'jobs', order: 2 };

/** A button of the header by its visible word. */
function headerAction(scope: ParentNode, word: string): HTMLElement | null {
  return (
    [...scope.querySelectorAll<HTMLElement>('app-screen-header button')].find(
      (candidate) => text(candidate) === word,
    ) ?? null
  );
}

describe('InvoiceEditPage', () => {
  let harness: RouterTestingHarness;

  beforeEach(async () => {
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
        {
          provide: InvoiceService,
          useValue: { get: vi.fn(() => of(savedInvoice())), generateLink: vi.fn() },
        },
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

  async function tap(control: HTMLElement | null | undefined, name: string): Promise<void> {
    expect(control, name).toBeTruthy();
    control!.click();
    await settle();
  }

  it('opened directly shows "Edit invoice", "‹ Invoice", no bell and no body, and "‹ Invoice" opens the Invoice', async () => {
    await harness.navigateByUrl(EDIT_URL);
    await settle();

    expect(headerTitle(root())).toBe('Edit invoice');
    expect(TestBed.inject(Title).getTitle()).toBe('Edit invoice');
    expect(headerBell(root())).toBeNull();
    expect(root().querySelector('app-invoice-edit-page')?.textContent?.trim()).toBe('');

    await tap(headerBack(root(), 'Invoice'), '‹ Invoice');

    expect(TestBed.inject(Router).url).toBe(INVOICE_URL);
  });

  it('Edit on the Invoice opened from another list, then "‹ Invoice", gives the Invoice back with "‹ Invoices"', async () => {
    await harness.navigateByUrl('/invoices');
    await TestBed.inject(Router).navigateByUrl(INVOICE_URL, {
      state: returnStateOf({ label: 'Invoices', url: '/invoices' }),
    });
    await settle();
    await tap(headerAction(root(), 'Edit'), 'Edit');
    expect(TestBed.inject(Router).url).toBe(EDIT_URL);
    expect(headerTitle(root())).toBe('Edit invoice');

    await tap(headerBack(root(), 'Invoice'), '‹ Invoice');

    expect(TestBed.inject(Router).url).toBe(INVOICE_URL);
    expect(headerTitle(root())).toBe('Invoice I-0001');
    expect(headerBack(root(), 'Invoices')).not.toBeNull();
  });
});
