import { PaymentMethod } from '../../api/generated/api-client';

/**
 * The words of the row under Total of a Paid Invoice, by how it was paid (Design Note 5.10-T2, decision 3; layouts
 * `provider_paid`, `provider_paid_in_cash`): "Paid in cash" for Cash, else "Paid" (Online, a method the client does not
 * know, or none). No API calls.
 */
export function paidLabelOf(method: string | undefined): string {
  return method === PaymentMethod.Cash ? 'Paid in cash' : 'Paid';
}
