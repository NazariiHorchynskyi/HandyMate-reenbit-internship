import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';
import { formatPhone } from '../../../shared/formatting/phone';
import { Icon } from '../../../shared/ui/icon/icon';
import { ChosenCustomer } from '../choose-customer/choose-customer';

/**
 * The Customer part of the New job form: one button that shows the hint "Choose customer", or the chosen Customer's
 * name, email and phone (no phone line for a Customer without a phone), with a chevron. A tap emits `pressed`; the form
 * opens Choose customer, also for a Customer already chosen.
 */
@Component({
  selector: 'app-customer-row',
  imports: [Icon],
  templateUrl: './customer-row.html',
  styleUrl: './customer-row.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CustomerRow {
  readonly customer = input<ChosenCustomer | null>(null);
  /** The error under the row shows: the border is red. */
  readonly invalid = input(false);
  /** The id of the error under the row, for `aria-describedby`. */
  readonly errorId = input<string>();

  readonly pressed = output<void>();

  private readonly button = viewChild.required<ElementRef<HTMLButtonElement>>('button');

  protected phoneOf(customer: ChosenCustomer): string | null {
    const phone = customer.phones[0];
    return phone ? formatPhone(phone) : null;
  }

  focus(): void {
    this.button().nativeElement.focus();
  }
}
