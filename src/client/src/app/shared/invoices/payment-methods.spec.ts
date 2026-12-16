import { PaymentMethod } from '../../api/generated/api-client';
import { paidLabelOf } from './payment-methods';

/* The words of a Paid Invoice's row under Total (Design Note 5.10-T2, decision 3). */
describe('paidLabelOf', () => {
  it('says "Paid" for Online and "Paid in cash" for Cash', () => {
    expect(paidLabelOf(PaymentMethod.Online)).toBe('Paid');
    expect(paidLabelOf(PaymentMethod.Cash)).toBe('Paid in cash');
  });

  // An older cached client meets a method that a newer server added: the row still reads right.
  it('says "Paid" for a method the client does not know, and for none', () => {
    expect(paidLabelOf('Check')).toBe('Paid');
    expect(paidLabelOf(undefined)).toBe('Paid');
  });
});
