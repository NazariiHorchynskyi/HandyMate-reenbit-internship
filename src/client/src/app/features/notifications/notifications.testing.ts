/*
 * For the Notifications specs: the cards of `layouts/notifications/` (Design Note 6.7-T2), the Provider's zone and
 * "today" they are told against.
 */

import { NotificationResponse, NotificationType } from '../../api/generated/api-client';

/** "Now" of the layouts: Mon, Nov 23, 2026, and the Provider's time zone (UTC−6 in November). */
export const NOTIFICATIONS_TODAY = '2026-11-23';
export const NOTIFICATIONS_ZONE = 'America/Chicago';

export function notification(more: Partial<NotificationResponse> = {}): NotificationResponse {
  return {
    id: 'n-1',
    type: NotificationType.EstimateApproved,
    documentId: 'd-1',
    documentNumber: 'E-0004',
    customerName: 'Rosa Peña',
    jobTitle: 'Change the filters',
    total: 64,
    comment: undefined,
    occurredAt: '2026-11-21T15:14:00Z',
    ...more,
  };
}

/** The four cards of `notifications_list_360.png`, newest first. */
export function layoutNotifications(): NotificationResponse[] {
  return [
    notification({
      id: 'n-4',
      type: NotificationType.InvoiceRejected,
      documentNumber: 'I-0004',
      customerName: 'Dana Pryor',
      jobTitle: 'Replace the kitchen faucet',
      total: 187.43,
      comment:
        'Can you do $170 instead? The faucet was cheaper at the store, so I think the price is a bit too high',
      occurredAt: '2026-11-23T15:14:00Z',
    }),
    notification({
      id: 'n-3',
      type: NotificationType.InvoicePaid,
      documentNumber: 'I-0003',
      customerName: 'Marcus Bell',
      jobTitle: 'Flush the water heater',
      total: 96.24,
      occurredAt: '2026-11-23T00:40:00Z',
    }),
    notification({
      id: 'n-2',
      type: NotificationType.EstimateRejected,
      documentNumber: 'E-0005',
      customerName: 'Hollis Grant',
      jobTitle: 'Look at the AC unit and give a price',
      total: 141.65,
      comment: 'Can you do $120? That is what the other company asked for the same job and I would',
      occurredAt: '2026-11-22T20:05:00Z',
    }),
    notification({
      id: 'n-1',
      type: NotificationType.EstimateApproved,
      documentNumber: 'E-0004',
      customerName: 'Rosa Peña',
      jobTitle: 'Change the filters',
      total: 64,
      occurredAt: '2026-11-21T15:14:00Z',
    }),
  ];
}

/** The visible texts of `scope` in reading order, one per text node, so the markup around them is free. */
export function visibleLines(scope: Element): string[] {
  const found: string[] = [];
  const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const value = (node.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (value) {
      found.push(value);
    }
  }
  return found;
}

/** What a card says, its lines joined by a space: "Rosa Peña approved estimate E-0004 · $64.00 Change the filters …". */
export function cardText(card: Element): string {
  return visibleLines(card).join(' ');
}
