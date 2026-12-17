import { NotificationType } from '../../api/generated/api-client';
import { NOTIFICATIONS_TODAY, NOTIFICATIONS_ZONE, notification } from './notifications.testing';
import {
  notificationSentenceOf,
  notificationSentenceText,
  notificationTimeOf,
} from './notification-text';

describe('the sentence of a notification (Design Note 6.7-T2, section 2, step 6)', () => {
  it.each([
    [NotificationType.EstimateApproved, 'Linda Brown approved estimate E-0001 · $187.43'],
    [NotificationType.EstimateRejected, 'Linda Brown rejected estimate E-0001 · $187.43'],
    [NotificationType.InvoicePaid, 'Linda Brown paid invoice E-0001 · $187.43'],
    [NotificationType.InvoiceRejected, 'Linda Brown rejected invoice E-0001 · $187.43'],
  ])('says what the Customer did for %s', (type, sentence) => {
    const parts = notificationSentenceOf(
      notification({
        type,
        customerName: 'Linda Brown',
        documentNumber: 'E-0001',
        total: 187.43,
      }),
    );

    expect(notificationSentenceText(parts)).toBe(sentence);
  });

  it('gives the number apart, so the card can keep it on one line', () => {
    const parts = notificationSentenceOf(
      notification({
        type: NotificationType.InvoiceRejected,
        customerName: 'Dana Pryor',
        documentNumber: 'I-0004',
        total: 187.43,
      }),
    );

    expect(parts).toEqual({
      lead: 'Dana Pryor rejected invoice',
      number: 'I-0004',
      total: '$187.43',
    });
  });

  it('writes the amount as US currency: thousands, two decimals', () => {
    expect(notificationSentenceOf(notification({ total: 1234.5 })).total).toBe('$1,234.50');
    expect(notificationSentenceOf(notification({ total: 64 })).total).toBe('$64.00');
  });

  it('still says something for a type it does not know', () => {
    const parts = notificationSentenceOf(
      notification({
        type: 'Something' as unknown as NotificationType,
        customerName: 'Dana Pryor',
      }),
    );

    expect(notificationSentenceText(parts)).toBe('Dana Pryor answered E-0004 · $64.00');
  });
});

describe('the time of a notification (Design Note 6.7-T2, section 2, step 6)', () => {
  const today = { date: NOTIFICATIONS_TODAY, time: '09:00' };

  it('says "Today, 9:14 AM" for the Provider\'s day', () => {
    expect(notificationTimeOf('2026-11-23T15:14:00Z', today, NOTIFICATIONS_ZONE)).toBe(
      'Today, 9:14 AM',
    );
  });

  it('says "Yesterday, 6:40 PM" for the day before, in the Provider\'s zone', () => {
    // 00:40 UTC on the 23rd is 6:40 PM on the 22nd in Chicago.
    expect(notificationTimeOf('2026-11-23T00:40:00Z', today, NOTIFICATIONS_ZONE)).toBe(
      'Yesterday, 6:40 PM',
    );
  });

  it('says the date for anything older: "11/21/2026, 9:14 AM"', () => {
    expect(notificationTimeOf('2026-11-21T15:14:00Z', today, NOTIFICATIONS_ZONE)).toBe(
      '11/21/2026, 9:14 AM',
    );
    expect(notificationTimeOf('2025-12-31T23:59:00Z', today, NOTIFICATIONS_ZONE)).toBe(
      '12/31/2025, 5:59 PM',
    );
  });

  it("changes the day at the Provider's midnight, not at UTC midnight", () => {
    expect(notificationTimeOf('2026-11-23T06:00:00Z', today, NOTIFICATIONS_ZONE)).toBe(
      'Today, 12:00 AM',
    );
    expect(notificationTimeOf('2026-11-23T05:59:00Z', today, NOTIFICATIONS_ZONE)).toBe(
      'Yesterday, 11:59 PM',
    );
  });

  it('tells the same instant in another zone', () => {
    // 7:30 AM UTC is 1:30 AM in Chicago (today) and 11:30 PM the day before in Los Angeles.
    expect(notificationTimeOf('2026-11-23T07:30:00Z', today, NOTIFICATIONS_ZONE)).toBe(
      'Today, 1:30 AM',
    );
    expect(notificationTimeOf('2026-11-23T07:30:00Z', today, 'America/Los_Angeles')).toBe(
      'Yesterday, 11:30 PM',
    );
  });

  it('says the date for a time after today, never "Today"', () => {
    expect(notificationTimeOf('2026-11-24T16:00:00Z', today, NOTIFICATIONS_ZONE)).toBe(
      '11/24/2026, 10:00 AM',
    );
  });

  it('is empty, and does not throw, for a time it cannot read', () => {
    expect(notificationTimeOf('not a time', today, NOTIFICATIONS_ZONE)).toBe('');
  });
});
