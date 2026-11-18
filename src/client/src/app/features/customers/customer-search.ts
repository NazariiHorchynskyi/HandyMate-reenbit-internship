import { CustomerListItemResponse } from '../../api/generated/api-client';
import { formatPhone } from '../../shared/formatting/phone';

/** One row of the Customers list as the screen shows it (Design Note 2.3-T4, data flow 4). */
export interface CustomerRow {
  readonly id: string;
  readonly name: string;
  /** The phone that matched, else the first phone, else the first Address; none when the Customer has neither. */
  readonly meta: string | undefined;
}

/**
 * The rows that match the search text, in the server's order (A–Z). Nothing is sent to the server: the list is
 * filtered in the browser (Design Note 2.3-T4, data flow 3).
 *
 * - The text is trimmed; an empty text keeps every row.
 * - Name: contains the text, ignoring case and accents.
 * - Phone: only for a text with a digit and no letter; its digits are found anywhere in any phone, so "(555) 010" and
 *   "555-01" work and "Apt 2" never matches a phone.
 */
export function searchCustomers(
  items: readonly CustomerListItemResponse[],
  text: string,
): CustomerRow[] {
  const search = fold(text.trim());
  const digits = /\p{L}/u.test(search) ? '' : search.replace(/\D/g, '');
  const rows: CustomerRow[] = [];
  for (const item of items) {
    const phone = digits ? item.phones.find((p) => p.includes(digits)) : undefined;
    if (phone !== undefined || fold(item.name).includes(search)) {
      rows.push({ id: item.id, name: item.name, meta: metaLine(item, phone) });
    }
  }
  return rows;
}

/** The counter above the list: "9 customers" without a search, "2 customers found" while searching. */
export function counterText(count: number, searching: boolean): string {
  const noun = count === 1 ? 'customer' : 'customers';
  return searching ? `${count} ${noun} found` : `${count} ${noun}`;
}

function metaLine(
  item: CustomerListItemResponse,
  matchedPhone: string | undefined,
): string | undefined {
  const phone = matchedPhone ?? item.phones[0];
  return phone !== undefined ? formatPhone(phone) : item.firstAddress || undefined;
}

/** Lower case without accents: "José" and "jose" are the same. */
function fold(value: string): string {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}
