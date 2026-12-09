import { InvoiceStatus } from '../../api/generated/api-client';
import { StatusFamily, UNKNOWN_STATUS_LOOK } from '../ui/status-chip/status-chip';

/** How an Invoice status shows: its word and the chip family of its colour (DESIGN.md "Status chip"). */
export interface InvoiceStatusLook {
  readonly word: string;
  readonly family: StatusFamily;
}

/**
 * The four Invoice statuses in one place for every screen (Design Note 5.1-T2, decision 2), with the words and
 * families of the Estimate chips: Pending neutral, Rejected warning, Paid success, Canceled danger. No API calls.
 */
export const INVOICE_STATUSES: Readonly<Record<InvoiceStatus, InvoiceStatusLook>> = {
  [InvoiceStatus.Pending]: { word: 'Pending', family: 'neutral' },
  [InvoiceStatus.Rejected]: { word: 'Rejected', family: 'warning' },
  [InvoiceStatus.Paid]: { word: 'Paid', family: 'success' },
  [InvoiceStatus.Canceled]: { word: 'Canceled', family: 'danger' },
};

/**
 * The look of `status`; any value that is not one of the four (another case, a name every object has such as
 * `toString`) gets `UNKNOWN_STATUS_LOOK`, so a status the client does not know yet never fails a screen.
 */
export function invoiceStatusLook(status: string): InvoiceStatusLook {
  if (!Object.hasOwn(INVOICE_STATUSES, status)) {
    return UNKNOWN_STATUS_LOOK;
  }
  return INVOICE_STATUSES[status as InvoiceStatus];
}
