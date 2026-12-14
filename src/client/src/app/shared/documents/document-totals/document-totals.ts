import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { formatCurrency } from '../../formatting/formatting';
import { formatRate } from '../document-money';

/** The tax line: "Sales tax (8.25%)" and its amount; "Tax (8.25%)" with no name. */
export interface DocumentTaxLine {
  readonly name?: string;
  /** In percent, e.g. 8.25. */
  readonly rate: number;
  /** In USD. */
  readonly amount: number;
}

/**
 * The grey totals panel at the end of the Estimate sheet (DESIGN.md "Totals block"; Design Notes 4.1-T2 build, decision
 * 3, and 4.3-T2 build, decision 2): Subtotal, the tax line ("Sales tax (8.25%)", or "Tax (8.25%)" with no name) only
 * when there is tax, then Total larger and bold; the amounts on the right. Nothing in it can be tapped. At large text
 * the tax line wraps as Subtotal does: when the name and the amount don't fit side by side, the amount moves under the
 * name, so no word breaks. The sheet passes the formatted amounts. An Approved Estimate adds "Approved on MM/DD/YYYY"
 * under Total, in the success colour with the date bold (Design Note 4.6-T2 build, A1; layout `estimate_approved`); a
 * Paid Invoice the same row as "Paid MM/DD/YYYY", or "Paid in cash MM/DD/YYYY" (Design Note 5.10-T2, decision 3;
 * layouts `provider_paid`, `provider_paid_in_cash`).
 */
@Component({
  selector: 'app-document-totals',
  template: `
    <dl class="totals">
      <div class="total-line">
        <dt>Subtotal</dt>
        <dd>{{ subtotal() }}</dd>
      </div>
      @if (tax(); as line) {
        <div class="total-line tax">
          <dt>{{ line.label }}</dt>
          <dd>{{ line.amount }}</dd>
        </div>
      }
      <div class="total-line grand">
        <dt>Total</dt>
        <dd>{{ total() }}</dd>
      </div>
      @if (approvedOn(); as date) {
        <div class="total-line approved">
          <dt>Approved on</dt>
          <dd>{{ date }}</dd>
        </div>
      }
      @if (paidOn(); as date) {
        <div class="total-line approved">
          <dt>{{ paidInCash() ? 'Paid in cash' : 'Paid' }}</dt>
          <dd>{{ date }}</dd>
        </div>
      }
    </dl>
  `,
  styleUrl: './document-totals.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocumentTotals {
  readonly subtotal = input.required<string>();
  readonly total = input.required<string>();
  /** The tax line, or `null` for none (no Taxable item, or a rate of 0). */
  readonly taxLine = input<DocumentTaxLine | null>(null);
  /** "MM/DD/YYYY" of an Approved Estimate, or `null` for none (the form never sets it). */
  readonly approvedOn = input<string | null>(null);
  /** "MM/DD/YYYY" of a Paid Invoice, or `null` for none. */
  readonly paidOn = input<string | null>(null);
  /** The Paid Invoice was paid in cash: the row says "Paid in cash". */
  readonly paidInCash = input(false);

  /** The words and the amount of the tax line, as shown. */
  protected readonly tax = computed(() => {
    const line = this.taxLine();
    return line
      ? {
          label: `${line.name || 'Tax'} (${formatRate(line.rate)}%)`,
          amount: formatCurrency(line.amount),
        }
      : null;
  });
}
