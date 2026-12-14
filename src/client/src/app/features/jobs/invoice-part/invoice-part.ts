import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { InvoiceSummaryResponse } from '../../../api/generated/api-client';
import { formatCurrency, formatDate } from '../../../shared/formatting/formatting';
import { invoiceStatusLook } from '../../../shared/invoices/invoice-statuses';
import { Icon } from '../../../shared/ui/icon/icon';
import { Spinner } from '../../../shared/ui/spinner/spinner';
import { StatusChip, StatusFamily } from '../../../shared/ui/status-chip/status-chip';

/** What the Invoice's row shows. */
interface InvoiceRowView {
  readonly number: string;
  readonly created: string;
  readonly total: string;
  readonly word: string;
  readonly family: StatusFamily;
  readonly label: string;
}

/**
 * The Invoice part of the Job screen, after the Estimate part (Design Note 5.1-T2; layouts `layouts/invoice-part/`):
 * the heading "Invoice" and the Invoice's row as one button, "Invoice I-0001" in bold and "Created MM/DD/YYYY" on the
 * left, the Total over the status chip on the right, then ›. The row opens the Invoice (`opened`). With no Invoice
 * (`undefined`, or the `null` the server sends) the part is still drawn (Design Note 5.2-T2, decision 7; layouts
 * `layouts/invoice-form/job_no_invoice`): "No invoice yet." with **Add invoice** only when `canAdd` (`add`), as the
 * Estimate part.
 */
@Component({
  selector: 'app-invoice-part',
  imports: [Icon, Spinner, StatusChip],
  templateUrl: './invoice-part.html',
  styleUrl: './invoice-part.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InvoicePart {
  /** The Job's Invoice; `undefined` or `null` when it has none. */
  readonly invoice = input<InvoiceSummaryResponse | undefined | null>(undefined);
  /** Add invoice shows: an Active Job with no Estimate and no Invoice (`canAddInvoice`). */
  readonly canAdd = input(false);
  /**
   * Add invoice is working (the Job page's `from-estimate` is on its way): a spinner, `disabled` and `aria-busy`, as a
   * banner's busy button, and taps send nothing.
   */
  readonly busy = input(false);

  /** Add invoice was tapped. */
  readonly add = output<void>();

  /** The Invoice's row was tapped. */
  readonly opened = output<void>();

  protected onAdd(): void {
    if (!this.busy()) {
      this.add.emit();
    }
  }

  protected readonly row = computed<InvoiceRowView | null>(() => {
    const invoice = this.invoice();
    if (!invoice) {
      return null;
    }
    const look = invoiceStatusLook(invoice.status);
    const number = `Invoice ${invoice.number}`;
    const created = `Created ${formatDate(invoice.createdOn)}`;
    const total = formatCurrency(invoice.total);
    return {
      number,
      created,
      total,
      word: look.word,
      family: look.family,
      label: `${number}, ${created}, ${total}, ${look.word}`,
    };
  });
}
