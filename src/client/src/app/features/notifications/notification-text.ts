import { NotificationResponse, NotificationType } from '../../api/generated/api-client';
import { formatCurrency } from '../../shared/formatting/currency';
import { dayNumberOf, wallClock, pad } from '../../shared/formatting/date';
import { formatDateTime, formatTime } from '../../shared/formatting/time';
import { VisitNow } from '../../shared/time/visit-now';

/**
 * What a card says (Design Note 6.7-T2, section 2, step 6), as pure functions: the sentence and the time. The sentence
 * comes in parts, so the card can keep the number on one line.
 */
export interface NotificationSentence {
  /** Who did what: "Dana Pryor rejected invoice". */
  readonly lead: string;
  /** The document's number, "I-0004": never broken over two lines. */
  readonly number: string;
  /** The stored total as US currency, "$187.43". */
  readonly total: string;
}

/** What the Customer did, by type; a type the client does not know gets a plain "answered". */
const ACTIONS: Readonly<Record<NotificationType, string>> = {
  [NotificationType.EstimateApproved]: 'approved estimate',
  [NotificationType.EstimateRejected]: 'rejected estimate',
  [NotificationType.InvoicePaid]: 'paid invoice',
  [NotificationType.InvoiceRejected]: 'rejected invoice',
};

export function notificationSentenceOf(notification: NotificationResponse): NotificationSentence {
  const action = Object.hasOwn(ACTIONS, notification.type)
    ? ACTIONS[notification.type]
    : 'answered';
  return {
    lead: `${notification.customerName} ${action}`,
    number: notification.documentNumber,
    total: formatCurrency(notification.total),
  };
}

/** The sentence as one line of text: "Dana Pryor rejected invoice I-0004 · $187.43". */
export function notificationSentenceText(sentence: NotificationSentence): string {
  return `${sentence.lead} ${sentence.number} · ${sentence.total}`;
}

/**
 * When the Customer answered, in the Provider's time zone, against the Provider's day today (`VISIT_NOW`): "Today, 9:14
 * AM", "Yesterday, 6:40 PM", else "11/21/2026, 9:14 AM". Empty for a time it cannot read.
 */
export function notificationTimeOf(occurredAt: string, now: VisitNow, zone?: string): string {
  const instant = new Date(occurredAt);
  if (Number.isNaN(instant.getTime())) {
    return '';
  }
  const timeZone = knownZone(zone);
  const clock = wallClock(instant, timeZone);
  const day = `${pad(clock.year, 4)}-${pad(clock.month)}-${pad(clock.day)}`;
  switch (dayNumberOf(day) - dayNumberOf(now.date)) {
    case 0:
      return `Today, ${formatTime(instant, timeZone)}`;
    case -1:
      return `Yesterday, ${formatTime(instant, timeZone)}`;
    default:
      return formatDateTime(instant, timeZone);
  }
}

/** The zone when the browser knows it, else `undefined`, the browser's own (as `nowIn` does for `VISIT_NOW`). */
function knownZone(zone: string | undefined): string | undefined {
  if (zone === undefined) {
    return undefined;
  }
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone });
    return zone;
  } catch {
    return undefined;
  }
}
