import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TAX_LINE, inOrder, text } from '../documents.testing';
import { DocumentTaxLine, DocumentTotals } from './document-totals';

/*
 * The totals block (Design Note 4.3-T2 tests, section 4.2; layouts `estimate_tax_line`, `estimate_no_taxable`):
 * Subtotal, the tax line "Sales tax (8.25%)" and its amount when there is tax, then Total. No "from Settings" (the
 * BA, 2 Dec 2026), and nothing to tap. A host binds the inputs; found by visible text only.
 *
 * Red by design until the build (4.3-T2, step 3).
 */

const SALES_TAX: DocumentTaxLine = { name: 'Sales tax', rate: 8.25, amount: 7.43 };

@Component({
  selector: 'app-document-totals-host',
  imports: [DocumentTotals],
  template: `
    <app-document-totals
      [subtotal]="subtotal()"
      [total]="total()"
      [taxLine]="taxLine()"
      [approvedOn]="approvedOn()"
      [paidOn]="paidOn()"
      [paidLabel]="paidLabel()"
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly subtotal = signal('$275.00');
  readonly total = signal('$282.43');
  readonly taxLine = signal<DocumentTaxLine | null>(SALES_TAX);
  readonly approvedOn = signal<string | null>(null);
  readonly paidOn = signal<string | null>(null);
  readonly paidLabel = signal('Paid');
}

describe('DocumentTotals', () => {
  let fixture: ComponentFixture<Host>;

  beforeEach(() => {
    fixture = TestBed.createComponent(Host);
  });

  function root(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  async function show(
    taxLine: DocumentTaxLine | null,
    subtotal = '$275.00',
    total = '$282.43',
  ): Promise<void> {
    fixture.componentInstance.taxLine.set(taxLine);
    fixture.componentInstance.subtotal.set(subtotal);
    fixture.componentInstance.total.set(total);
    fixture.detectChanges();
    await fixture.whenStable();
  }

  it('shows Subtotal, "Sales tax (8.25%)" with its amount, then Total, and no "from Settings"', async () => {
    await show(SALES_TAX);

    const whole = text(root());
    const order = ['Subtotal', '$275.00', 'Sales tax (8.25%)', '$7.43', 'Total', '$282.43'];
    expect(inOrder(whole, order), `in this order: ${order.join(' | ')}\nshown: ${whole}`).toBe(
      true,
    );
    expect(whole).toMatch(/Sales tax \(8\.25%\)\s*\$7\.43/);
    expect(whole).not.toContain('from Settings');
  });

  it.each([
    { rate: 8.25, shown: '8.25%', stored: '8.250' },
    { rate: 8, shown: '8%', stored: '8.000' },
    { rate: 8.5, shown: '8.5%', stored: '8.500' },
    { rate: 8.875, shown: '8.875%', stored: '8.875' },
  ])('shows the rate $stored as "$shown"', async ({ rate, shown }) => {
    await show({ ...SALES_TAX, rate });

    expect(text(root())).toContain(`Sales tax (${shown})`);
  });

  it('shows "Tax (8.25%)" when the tax has no name', async () => {
    await show({ rate: 8.25, amount: 7.43 });

    expect(text(root())).toMatch(/Tax \(8\.25%\)\s*\$7\.43/);
  });

  it('has nothing in it to tap or change', async () => {
    await show(SALES_TAX);

    expect(text(root()), 'the tax line').toContain('Sales tax (8.25%)');
    expect(
      root().querySelectorAll(
        'a, button, input, select, textarea, [tabindex], [role="button"], [role="link"], [contenteditable="true"]',
      ),
    ).toHaveLength(0);
  });

  it('with no tax shows Subtotal and Total only, with no tax line', async () => {
    await show(null, '$185.00', '$185.00');

    const whole = text(root());
    expect(whole).toMatch(/Subtotal\s*\$185\.00/);
    expect(whole).toMatch(/Total\s*\$185\.00/);
    expect(whole).not.toMatch(TAX_LINE);
  });

  // Added in the 4.6-T2 build (Design Note 4.6-T2 build, A1; layout `estimate_approved`); "Approved", not "Approved on",
  // since BUG-032.
  it('shows "Approved" and the date under Total when it is given, and nothing of it otherwise', async () => {
    await show(SALES_TAX);
    expect(text(root())).not.toContain('Approved');

    fixture.componentInstance.approvedOn.set('11/21/2026');
    await show(SALES_TAX);

    expect(text(root())).toMatch(/Total\s*\$282\.43\s*Approved\s*11\/21\/2026$/);
  });

  // BUG-032 (Job screen_Profit block_2026.12.18.pdf): the date after "Approved", "Paid" or "Paid in cash" is regular,
  // not bold. Only "not bold" is compared, so it holds in jsdom and in a browser alike.
  it.each<[string, { approvedOn?: string; paidOn?: string; paidLabel?: string }]>([
    ['Approved', { approvedOn: '11/21/2026' }],
    ['Paid', { paidOn: '11/24/2026' }],
    ['Paid in cash', { paidOn: '11/24/2026', paidLabel: 'Paid in cash' }],
  ])('shows the date after "%s" in regular, not bold', async (words, row) => {
    const host = fixture.componentInstance;
    host.approvedOn.set(row.approvedOn ?? null);
    host.paidOn.set(row.paidOn ?? null);
    host.paidLabel.set(row.paidLabel ?? 'Paid');
    await show(SALES_TAX);

    const line = root().querySelector('.total-line.status-line')!;
    expect(text(line.querySelector('dt')!)).toBe(words);
    expect(['700', 'bold']).not.toContain(getComputedStyle(line.querySelector('dd')!).fontWeight);
  });

  // Added in 5.10-T2 (Design Note 5.10-T2, decision 3; layouts `provider_paid`, `provider_paid_in_cash`).
  it('shows "Paid" and the date under Total for a Paid Invoice, as the "Approved" row, and nothing of it otherwise', async () => {
    await show(SALES_TAX);
    expect(text(root())).not.toContain('Paid');

    fixture.componentInstance.paidOn.set('11/24/2026');
    await show(SALES_TAX);

    expect(text(root())).toMatch(/Total\s*\$282\.43\s*Paid\s*11\/24\/2026$/);
    expect(text(root())).not.toContain('Paid in cash');
    expect(root().querySelector('.total-line.status-line')).not.toBeNull();
  });

  it('shows the label it is given ("Paid in cash") and the date under Total', async () => {
    fixture.componentInstance.paidOn.set('11/24/2026');
    fixture.componentInstance.paidLabel.set('Paid in cash');
    await show(SALES_TAX);

    expect(text(root())).toMatch(/Total\s*\$282\.43\s*Paid in cash\s*11\/24\/2026$/);
  });
});
