import { PaymentMethod } from '../../api/generated/api-client';
import { formatDate } from '../formatting/formatting';

/**
 * The words of the row under Total of a Paid Invoice, by how it was paid (Design Note 5.10-T2, decision 3; layouts
 * `provider_paid`, `provider_paid_in_cash`): "Paid in cash" for Cash, else "Paid" (Online, a method the client does not
 * know, or none). No API calls.
 */
export function paidLabelOf(method: string | undefined): string {
  return method === PaymentMethod.Cash ? 'Paid in cash' : 'Paid';
}

/**
 * The Customer's line of a Paid Invoice (BUG-058; EXPERIENCE.md, Customer Invoice page, Paid state): "You paid this
 * invoice in cash on MM/DD/YYYY." for Cash, else "You paid this invoice on MM/DD/YYYY." (Online, a method the client
 * does not know, or none). No API calls.
 */
export function customerPaidLineOf(paidOn: string, method: string | undefined): string {
  const how = method === PaymentMethod.Cash ? ' in cash' : '';
  return `You paid this invoice${how} on ${formatDate(paidOn)}.`;
}
