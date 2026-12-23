import { CustomerListItemResponse } from '../../api/generated/api-client';
import { fold, phoneDigits } from '../../shared/formatting/fold';
import { compareNames } from '../../shared/formatting/name-order';
import { formatPhone } from '../../shared/formatting/phone';

/** One row of the Customers list as the screen shows it (Design Note 2.3-T4, data flow 4). */
export interface CustomerRow {
  readonly id: string;
  readonly name: string;
  /** The phone that matched, else the first phone, else the first Address; none when the Customer has neither. */
  readonly meta: string | undefined;
}

/** A Customer that matches the search, with the phone to show for it (Design Note 3.2-T2c, 4.2). */
export interface CustomerMatch {
  readonly customer: CustomerListItemResponse;
  /** 10 digits: the phone that matched, else the first phone; none when the Customer has no phone. */
  readonly phone: string | undefined;
}

/**
 * The Customers that match the search text, in the order of every list of names (`compareNames`, BUG-048). Nothing is
 * sent to the server: the list is sorted and filtered in the browser (Design Note 2.3-T4, data flow 3). The Customers
 * tab, Archived customers and Choose customer share this rule.
 *
 * - The text is trimmed; an empty text keeps every Customer.
 * - Name: contains the text, ignoring case and accents. The email is never searched.
 * - Phone: only for a text with a digit and no letter; its digits are found anywhere in any phone, so "(555) 010" and
 *   "555-01" work and "Apt 2" never matches a phone.
 */
export function matchCustomers(
  items: readonly CustomerListItemResponse[],
  text: string,
): CustomerMatch[] {
  const search = fold(text.trim());
  const digits = phoneDigits(text);
  const matches: CustomerMatch[] = [];
  for (const item of [...items].sort(compareNames)) {
    const matched = digits ? item.phones.find((p) => p.includes(digits)) : undefined;
    if (matched !== undefined || fold(item.name).includes(search)) {
      matches.push({ customer: item, phone: matched ?? item.phones[0] });
    }
  }
  return matches;
}

/** The rows of the Customers and Archived customers lists that match the search text (`matchCustomers`). */
export function searchCustomers(
  items: readonly CustomerListItemResponse[],
  text: string,
): CustomerRow[] {
  return matchCustomers(items, text).map(({ customer, phone }) => ({
    id: customer.id,
    name: customer.name,
    meta: phone !== undefined ? formatPhone(phone) : customer.firstAddress || undefined,
  }));
}

/** The words the counter uses for one and for several (or no) Customers. */
export interface CounterNoun {
  readonly one: string;
  readonly many: string;
}

/** The Customers list: "9 customers". */
export const CUSTOMER_NOUN: CounterNoun = { one: 'customer', many: 'customers' };

/** The Archived customers screen (2.3-T3): "3 archived customers". */
export const ARCHIVED_CUSTOMER_NOUN: CounterNoun = {
  one: 'archived customer',
  many: 'archived customers',
};

/** The Jobs list and Choose job: "8 jobs", "1 job found". */
export const JOB_NOUN: CounterNoun = { one: 'job', many: 'jobs' };

/** My Items and Choose items: "12 items", "1 item found". */
export const ITEM_NOUN: CounterNoun = { one: 'item', many: 'items' };

/**
 * The counter above the list: "9 customers" without a search, "2 customers found" while searching. `noun` names the
 * Customers without a search; `foundNoun` names them while searching ("customers found" by default, on the Archived
 * screen too, 2.3-T1; "estimates found" on the Estimates tab, 4.13-T2).
 */
export function counterText(
  count: number,
  searching: boolean,
  noun = CUSTOMER_NOUN,
  foundNoun = CUSTOMER_NOUN,
): string {
  if (searching) {
    return `${count} ${count === 1 ? foundNoun.one : foundNoun.many} found`;
  }
  return `${count} ${count === 1 ? noun.one : noun.many}`;
}
