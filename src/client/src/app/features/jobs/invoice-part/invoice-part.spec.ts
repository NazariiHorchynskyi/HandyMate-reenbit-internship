import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { InvoiceStatus, InvoiceSummaryResponse } from '../../../api/generated/api-client';
import { accessibleName, drawnAsCard, text } from '../jobs.testing';
import { InvoicePart } from './invoice-part';

/*
 * The Invoice part of the Job screen (Design Note 5.1-T2; Design Note 5.2-T2, decision 7; layouts `job_with_invoice`,
 * `layouts/invoice-form/job_no_invoice` and `job_no_invoice_estimate`): always the heading "Invoice", then the
 * Invoice's row, or "No invoice yet." with **Add invoice** only when `canAdd`. A host binds the inputs and counts the
 * outputs.
 */

const INVOICE: InvoiceSummaryResponse = {
  id: 'i-1',
  number: 'I-0001',
  status: InvoiceStatus.Pending,
  createdOn: '2026-12-08',
  subtotal: 275,
  total: 282.43,
  version: 0,
};

@Component({
  selector: 'app-invoice-part-host',
  imports: [InvoicePart],
  template: `
    <app-invoice-part
      [invoice]="invoice()"
      [canAdd]="canAdd()"
      (add)="adds = adds + 1"
      (opened)="opens = opens + 1"
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly invoice = signal<InvoiceSummaryResponse | undefined | null>(undefined);
  readonly canAdd = signal(false);
  adds = 0;
  opens = 0;
}

describe('InvoicePart', () => {
  let fixture: ComponentFixture<Host>;

  beforeEach(() => {
    fixture = TestBed.createComponent(Host);
    document.body.appendChild(fixture.nativeElement as HTMLElement);
  });

  afterEach(() => (fixture.nativeElement as HTMLElement).remove());

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  async function show(invoice: InvoiceSummaryResponse | undefined | null): Promise<void> {
    fixture.componentInstance.invoice.set(invoice);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function rows(): HTMLElement[] {
    return [...root().querySelectorAll<HTMLElement>('a, button')].filter((candidate) =>
      accessibleName(candidate).startsWith('Invoice I-0001'),
    );
  }

  /** The heading, the texts and the buttons of the part, in order. */
  function lines(): string[] {
    return [...root().querySelectorAll('h2, p, button')].map((line) => text(line));
  }

  function addInvoice(): HTMLElement[] {
    return [...root().querySelectorAll<HTMLElement>('a, button')].filter(
      (candidate) => accessibleName(candidate) === 'Add invoice',
    );
  }

  it.each([undefined, null])(
    'with %s shows the heading "Invoice" and "No invoice yet." with no Add invoice by default',
    async (invoice) => {
      await show(invoice);

      const heading = root().querySelector('h2, h3, [role="heading"]');
      expect(heading && text(heading)).toBe('Invoice');
      expect(lines()).toEqual(['Invoice', 'No invoice yet.']);
      expect(addInvoice()).toHaveLength(0);
    },
  );

  it('with no Invoice and canAdd shows Add invoice after "No invoice yet.", and a tap emits add once', async () => {
    fixture.componentInstance.canAdd.set(true);
    await show(undefined);

    expect(lines()).toEqual(['Invoice', 'No invoice yet.', 'Add invoice']);
    expect(addInvoice()).toHaveLength(1);
    expect(addInvoice()[0].tagName).toBe('BUTTON');

    addInvoice()[0].click();

    expect(fixture.componentInstance.adds).toBe(1);
    expect(fixture.componentInstance.opens).toBe(0);
  });

  // BUG-033: the empty line is a white card, and Add invoice is under the card, not in it.
  it('with no Invoice draws "No invoice yet." as a card, with Add invoice after the card', async () => {
    fixture.componentInstance.canAdd.set(true);
    await show(undefined);

    const empty = [...root().querySelectorAll<HTMLElement>('p')].find(
      (line) => text(line) === 'No invoice yet.',
    );
    expect(empty, '"No invoice yet."').toBeDefined();
    expect(drawnAsCard(empty!), 'a card').toBe(true);
    expect(empty!.contains(addInvoice()[0])).toBe(false);
    expect(
      empty!.compareDocumentPosition(addInvoice()[0]) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('with an Invoice shows its row and no Add invoice, even with canAdd', async () => {
    fixture.componentInstance.canAdd.set(true);
    await show(INVOICE);

    expect(rows()).toHaveLength(1);
    expect(addInvoice()).toHaveLength(0);
    expect(text(root())).not.toContain('No invoice yet.');
  });

  it('with an Invoice shows the heading, the number, the Created date, the total, the Pending chip and ›', async () => {
    await show(INVOICE);

    const heading = root().querySelector('h2, h3, [role="heading"]');
    expect(heading && text(heading)).toBe('Invoice');
    const whole = text(root());
    expect(whole).toContain('Invoice I-0001');
    expect(whole).toContain('Created 12/08/2026');
    expect(whole).toContain('$282.43');
    const chip = root().querySelector('app-status-chip');
    expect(chip && text(chip)).toBe('Pending');
    expect(chip?.classList).toContain('chip-neutral');
    expect(root().querySelector('app-icon[name="chevron-right"]')).not.toBeNull();
  });

  it('the row is one button named by the number, date, total and status, and a tap emits opened', async () => {
    await show(INVOICE);

    expect(rows()).toHaveLength(1);
    expect(accessibleName(rows()[0])).toBe('Invoice I-0001, Created 12/08/2026, $282.43, Pending');

    rows()[0].click();

    expect(fixture.componentInstance.opens).toBe(1);
  });

  it.each([
    [InvoiceStatus.Rejected, 'Rejected', 'chip-warning'],
    [InvoiceStatus.Paid, 'Paid', 'chip-success'],
    [InvoiceStatus.Canceled, 'Canceled', 'chip-danger'],
  ])('shows the chip for %s as %s in %s', async (status, word, family) => {
    await show({ ...INVOICE, status });

    const chip = root().querySelector('app-status-chip');
    expect(chip && text(chip)).toBe(word);
    expect(chip?.classList).toContain(family);
  });

  // A status the client does not know (an older cached client meets a newer server) must not fail the screen.
  it('shows a neutral "Status unavailable" chip for a status the client does not know', async () => {
    await show({ ...INVOICE, status: 'PartiallyPaid' as InvoiceStatus });

    const chip = root().querySelector('app-status-chip');
    expect(chip && text(chip)).toBe('Status unavailable');
    expect(chip?.classList).toContain('chip-neutral');
    expect(rows()).toHaveLength(1);
    expect(accessibleName(rows()[0])).toBe(
      'Invoice I-0001, Created 12/08/2026, $282.43, Status unavailable',
    );
  });
});
