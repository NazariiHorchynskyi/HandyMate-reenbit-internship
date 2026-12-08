import { InvoiceStatus } from '../../api/generated/api-client';
import { INVOICE_STATUSES, invoiceStatusLook } from './invoice-statuses';

/* The Invoice status registry (Design Note 5.1-T2, decision 2). */

describe('invoiceStatusLook', () => {
  it.each([
    [InvoiceStatus.Pending, 'Pending', 'neutral'],
    [InvoiceStatus.Rejected, 'Rejected', 'warning'],
    [InvoiceStatus.Paid, 'Paid', 'success'],
    [InvoiceStatus.Canceled, 'Canceled', 'danger'],
  ])('%s shows the word %s in the %s family', (status, word, family) => {
    expect(invoiceStatusLook(status)).toEqual({ word, family });
  });

  it('has exactly the four statuses', () => {
    expect(Object.keys(INVOICE_STATUSES)).toHaveLength(4);
  });

  it.each(['pending', 'Unknown', '', 'toString'])('throws for %j', (status) => {
    expect(() => invoiceStatusLook(status)).toThrow(`Unknown invoice status: ${status}`);
  });
});
