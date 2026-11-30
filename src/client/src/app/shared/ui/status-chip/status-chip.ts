import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** The five chip families of DESIGN.md "Status chip": each is a text colour on its tint. */
export type StatusFamily = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

/**
 * A status chip (DESIGN.md "Status chip"): a pill with the word, in one family's colours. The host gets the class
 * `chip-<family>`; the word is its text, so the accessible name always has it and the colour is never the only signal.
 * Built in 3.5-T2c; Estimates and Invoices reuse it.
 */
@Component({
  selector: 'app-status-chip',
  template: '{{ word() }}',
  styleUrl: './status-chip.scss',
  host: { '[class]': "'chip-' + family()" },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusChip {
  readonly word = input.required<string>();
  readonly family = input.required<StatusFamily>();
}
