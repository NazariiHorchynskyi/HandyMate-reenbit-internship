import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * The grey totals panel at the end of the Estimate sheet (DESIGN.md "Totals block"; Design Note 4.1-T2 build, decision
 * 3): Subtotal and Tax in body text, Total larger and bold, the amounts on the right. The sheet passes the formatted
 * amounts; the tax control comes with 4.3.
 */
@Component({
  selector: 'app-estimate-totals',
  template: `
    <dl class="totals">
      <div class="total-line">
        <dt>Subtotal</dt>
        <dd>{{ subtotal() }}</dd>
      </div>
      <div class="total-line">
        <dt>Tax</dt>
        <dd>{{ tax() }}</dd>
      </div>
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
  readonly tax = input.required<string>();
  readonly total = input.required<string>();
}
