import { PaymentMethod } from '../../api/generated/api-client';
import { customerPaidLineOf, paidLabelOf } from './payment-methods';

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

/* The Customer's line of a Paid Invoice (BUG-058). */
describe('customerPaidLineOf', () => {
  it('says who paid and, for Cash, how', () => {
    expect(customerPaidLineOf('2026-11-24', PaymentMethod.Online)).toBe(
      'You paid this invoice on 11/24/2026.',
    );
    expect(customerPaidLineOf('2026-11-24', PaymentMethod.Cash)).toBe(
      'You paid this invoice in cash on 11/24/2026.',
    );
  });

  it('leaves out "in cash" for a method the client does not know, and for none', () => {
    expect(customerPaidLineOf('2026-11-24', 'Check')).toBe('You paid this invoice on 11/24/2026.');
    expect(customerPaidLineOf('2026-11-24', undefined)).toBe(
      'You paid this invoice on 11/24/2026.',
    );
  });
});
