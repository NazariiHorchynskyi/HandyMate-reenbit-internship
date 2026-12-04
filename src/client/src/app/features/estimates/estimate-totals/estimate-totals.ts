import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { formatCurrency } from '../../../shared/formatting/formatting';
import { formatRate } from '../estimate-money';

/** The tax line: "Sales tax (8.25%)" and its amount; "Tax (8.25%)" with no name. */
export interface EstimateTaxLine {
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
 * name, so no word breaks. The sheet passes the formatted amounts.
 */
@Component({
  selector: 'app-estimate-totals',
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
    </dl>
  `,
  styleUrl: './estimate-totals.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EstimateTotals {
  readonly subtotal = input.required<string>();
  readonly total = input.required<string>();
  /** The tax line, or `null` for none (no Taxable item, or a rate of 0). */
  readonly taxLine = input<EstimateTaxLine | null>(null);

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
