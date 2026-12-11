import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { EstimateStatus, InvoiceStatus } from '../../../api/generated/api-client';
import { OtherScreen, text } from '../../estimates/estimates.testing';
import { DocumentKind, DocumentRow, ESTIMATE_LIST, INVOICE_LIST } from '../document-kinds';
import { estimateRow } from '../estimates-and-invoices.testing';
import { invoiceRow } from '../invoices.testing';
import { DocumentCard } from './document-card';

/*
 * One card of either tab of Estimates & Invoices (Design Note 4.13-T2, sections 4.1 and 4.2; layout
 * `estimates_tab_360`; made generic in Design Note 5.5-T2, decision 3, layout `invoices_tab_360`). The cases of the
 * Estimate card with `ESTIMATE_LIST`, then the same with `INVOICE_LIST`. Found by role and visible text.
 */

const RETURN_URL = '/more/estimates-and-invoices?q=faucet';
const INVOICES_RETURN_URL = '/more/estimates-and-invoices?q=faucet&tab=invoices';

@Component({
  selector: 'app-card-host',
  imports: [DocumentCard],
  template: `<app-document-card
    [document]="document()"
    [kind]="kind()"
    [returnUrl]="returnUrl()"
    (opened)="openedCount = openedCount + 1"
  />`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class CardHost {
  readonly document = signal<DocumentRow>(estimateRow());
  readonly kind = signal<DocumentKind>(ESTIMATE_LIST);
  readonly returnUrl = signal(RETURN_URL);
  openedCount = 0;
}

describe('DocumentCard', () => {
  async function render(
    document: DocumentRow = estimateRow(),
    kind: DocumentKind = ESTIMATE_LIST,
    returnUrl = RETURN_URL,
  ) {
    TestBed.configureTestingModule({
      providers: [
        provideLocationMocks(),
        provideRouter([
          { path: 'jobs/:jobId/estimates/:id', component: OtherScreen },
          { path: 'jobs/:jobId/invoices/:id', component: OtherScreen },
        ]),
      ],
    });
    const fixture = TestBed.createComponent(CardHost);
    fixture.componentInstance.document.set(document);
    fixture.componentInstance.kind.set(kind);
    fixture.componentInstance.returnUrl.set(returnUrl);
    fixture.detectChanges();
    await fixture.whenStable();
    return fixture;
  }

  function link(host: HTMLElement): HTMLAnchorElement | null {
    return host.querySelector<HTMLAnchorElement>('app-document-card a');
  }

  describe('an Estimate', () => {
    it('is one link with the Job title, the total, the Customer, the address, the number and date, the chip and ›', async () => {
      const host = (await render()).nativeElement as HTMLElement;
      const card = link(host);

      expect(card, 'the card is a link').not.toBeNull();
      const words = text(card!);
      expect(words).toContain(
        'Kitchen faucet replacement and new shut-off valves under both sinks',
      );
      expect(words).toContain('$214.49');
      expect(words).toContain('Dana Pryor');
      expect(words).toContain('14 Oak St, Austin, TX 78701');
      expect(words).toContain('E-0047 · 11/30/2026');
      expect(card!.querySelector('app-status-chip'), 'the shared chip').not.toBeNull();
      expect(card!.querySelector('app-icon'), 'the ›').not.toBeNull();
      // The title is first and the total right after it (the total at the top right).
      expect(words.indexOf('Kitchen faucet')).toBeLessThan(words.indexOf('$214.49'));
      expect(words.indexOf('$214.49')).toBeLessThan(words.indexOf('Dana Pryor'));
    });

    it('has no address line when the Job has no address', async () => {
      const host = (await render(estimateRow({ address: undefined }))).nativeElement as HTMLElement;
      const card = link(host);

      expect(card).not.toBeNull();
      expect(text(card!)).toContain('Dana Pryor');
      expect(text(card!)).not.toContain('Austin');
      expect(card!.querySelector('.address')).toBeNull();
    });

    it.each([
      [EstimateStatus.Draft, 'Pending', 'chip-neutral'],
      [EstimateStatus.Approved, 'Approved', 'chip-success'],
      [EstimateStatus.NotApproved, 'Rejected', 'chip-warning'],
      [EstimateStatus.Canceled, 'Canceled', 'chip-danger'],
    ])('shows a %s Estimate with the shared chip "%s" (%s)', async (status, word, family) => {
      const host = (await render(estimateRow({ status }))).nativeElement as HTMLElement;
      const chip = host.querySelector('app-document-card app-status-chip');

      expect(chip).not.toBeNull();
      expect(text(chip!)).toBe(word);
      expect(chip!.classList).toContain(family);
    });

    it('opens the Estimate screen of its Job with "Estimates" and the list\'s URL as the return target', async () => {
      const fixture = await render();
      const card = link(fixture.nativeElement as HTMLElement);

      expect(card?.getAttribute('href')).toBe('/jobs/job-47/estimates/e-47');

      card!.click();
      await fixture.whenStable();

      expect(TestBed.inject(Router).url).toBe('/jobs/job-47/estimates/e-47');
      expect(TestBed.inject(Location).getState()).toMatchObject({
        returnTarget: { label: 'Estimates', url: RETURN_URL },
      });
      expect(fixture.componentInstance.openedCount).toBe(1);
    });
  });

  // Added in 5.5-T2 (Design Note 5.5-T2, section 4.6; layout `invoices_tab_360`).
  describe('an Invoice', () => {
    it('is one link with the Job title, the total, the Customer, the address, the number and date, the chip and ›', async () => {
      const host = (await render(invoiceRow(), INVOICE_LIST, INVOICES_RETURN_URL))
        .nativeElement as HTMLElement;
      const card = link(host);

      expect(card, 'the card is a link').not.toBeNull();
      const words = text(card!);
      expect(words).toContain(
        'Kitchen faucet replacement and new shut-off valves under both sinks',
      );
      expect(words).toContain('$214.49');
      expect(words).toContain('Dana Pryor');
      expect(words).toContain('14 Oak St, Austin, TX 78701');
      expect(words).toContain('I-0003 · 11/30/2026');
      expect(card!.querySelector('app-status-chip'), 'the shared chip').not.toBeNull();
      expect(card!.querySelector('app-icon'), 'the ›').not.toBeNull();
      expect(words.indexOf('Kitchen faucet')).toBeLessThan(words.indexOf('$214.49'));
      expect(words.indexOf('$214.49')).toBeLessThan(words.indexOf('Dana Pryor'));
    });

    it('has no address line when the Job has no address', async () => {
      const host = (
        await render(invoiceRow({ address: undefined }), INVOICE_LIST, INVOICES_RETURN_URL)
      ).nativeElement as HTMLElement;
      const card = link(host);

      expect(card).not.toBeNull();
      expect(text(card!)).toContain('Dana Pryor');
      expect(text(card!)).not.toContain('Austin');
      expect(card!.querySelector('.address')).toBeNull();
    });

    it.each([
      [InvoiceStatus.Pending, 'Pending', 'chip-neutral'],
      [InvoiceStatus.Rejected, 'Rejected', 'chip-warning'],
      [InvoiceStatus.Paid, 'Paid', 'chip-success'],
      [InvoiceStatus.Canceled, 'Canceled', 'chip-danger'],
    ])('shows a %s Invoice with the shared chip "%s" (%s)', async (status, word, family) => {
      const host = (await render(invoiceRow({ status }), INVOICE_LIST, INVOICES_RETURN_URL))
        .nativeElement as HTMLElement;
      const chip = host.querySelector('app-document-card app-status-chip');

      expect(chip).not.toBeNull();
      expect(text(chip!)).toBe(word);
      expect(chip!.classList).toContain(family);
    });

    it('opens the Invoice screen of its Job with "Invoices" and the list\'s URL as the return target', async () => {
      const fixture = await render(invoiceRow(), INVOICE_LIST, INVOICES_RETURN_URL);
      const card = link(fixture.nativeElement as HTMLElement);

      expect(card?.getAttribute('href')).toBe('/jobs/job-3/invoices/i-3');

      card!.click();
      await fixture.whenStable();

      expect(TestBed.inject(Router).url).toBe('/jobs/job-3/invoices/i-3');
      expect(TestBed.inject(Location).getState()).toMatchObject({
        returnTarget: { label: 'Invoices', url: INVOICES_RETURN_URL },
      });
      expect(fixture.componentInstance.openedCount).toBe(1);
    });
  });
});
