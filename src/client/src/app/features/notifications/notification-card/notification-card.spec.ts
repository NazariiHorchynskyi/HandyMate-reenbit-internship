import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NotificationResponse, NotificationType } from '../../../api/generated/api-client';
import { text } from '../../../shared/testing/dom.testing';
import {
  NOTIFICATIONS_TODAY,
  NOTIFICATIONS_ZONE,
  layoutNotifications,
  notification,
  visibleLines,
} from '../notifications.testing';
import { NotificationCard } from './notification-card';

/*
 * One notification card (Design Note 6.7-T2, section 2, step 6; `layouts/notifications/notifications_list_360.png`):
 * plain text, not a link or a button. The sentence, the Job title, for a rejection the comment in quotes on one line
 * (cut by CSS, the whole text stays in the DOM), the time against `today` in the Provider's zone.
 */
describe('NotificationCard', () => {
  let fixture: ComponentFixture<NotificationCard>;

  function show(
    shown: NotificationResponse,
    timeZone: string | undefined = NOTIFICATIONS_ZONE,
  ): HTMLElement {
    fixture = TestBed.createComponent(NotificationCard);
    fixture.componentRef.setInput('notification', shown);
    fixture.componentRef.setInput('today', NOTIFICATIONS_TODAY);
    fixture.componentRef.setInput('timeZone', timeZone);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('shows the sentence, the Job title and the time of an approval, in this order', () => {
    const card = show(layoutNotifications()[3]);

    expect(visibleLines(card).join(' ')).toBe(
      'Rosa Peña approved estimate E-0004 · $64.00 Change the filters 11/21/2026, 9:14 AM',
    );
  });

  it('shows the sentence, the Job title, the quoted comment and the time of a rejection, in this order', () => {
    const card = show(layoutNotifications()[0]);

    const all = visibleLines(card).join(' ');
    expect(
      all.startsWith('Dana Pryor rejected invoice I-0004 · $187.43 Replace the kitchen faucet "'),
    ).toBe(true);
    expect(all.endsWith('" Today, 9:14 AM')).toBe(true);
    expect(all).toContain('"Can you do $170 instead?');
  });

  it('says "paid invoice" for a payment and tells yesterday', () => {
    const card = show(layoutNotifications()[1]);

    expect(visibleLines(card).join(' ')).toBe(
      'Marcus Bell paid invoice I-0003 · $96.24 Flush the water heater Yesterday, 6:40 PM',
    );
  });

  it('keeps the whole comment in the DOM, on one element, for the CSS to cut', () => {
    const long = `Can you do $120? ${'That is what the other company asked. '.repeat(12)}`.trim();
    const card = show(notification({ type: NotificationType.EstimateRejected, comment: long }));

    const quoted = visibleLines(card).find((line) => line.startsWith('"'));
    expect(quoted).toBe(`"${long}"`);
    expect(visibleLines(card).filter((line) => line.includes('Can you do'))).toHaveLength(1);
  });

  it('puts a comment with line breaks on one line', () => {
    const card = show(
      notification({
        type: NotificationType.InvoiceRejected,
        comment: 'Too high.\nCan you do $100?',
      }),
    );

    expect(visibleLines(card).find((line) => line.startsWith('"'))).toBe(
      '"Too high. Can you do $100?"',
    );
  });

  it('keeps the quotes the Customer typed inside the straight quotes', () => {
    const card = show(
      notification({ type: NotificationType.EstimateRejected, comment: 'Use the "small" one' }),
    );

    expect(visibleLines(card).find((line) => line.startsWith('"'))).toBe('"Use the "small" one"');
  });

  it.each([NotificationType.EstimateApproved, NotificationType.InvoicePaid])(
    'shows no quote line for %s, whatever the comment is',
    (type) => {
      const card = show(notification({ type, comment: undefined }));
      expect(card.querySelector('.comment')).toBeNull();
      expect(visibleLines(card).some((line) => line.startsWith('"'))).toBe(false);

      const withComment = show(notification({ type, comment: 'Thanks' }));
      expect(visibleLines(withComment).some((line) => line.includes('Thanks'))).toBe(false);
      expect(visibleLines(withComment).some((line) => line.startsWith('"'))).toBe(false);
    },
  );

  it.each([undefined, '', '   '])(
    'shows no quote line for a rejection with the comment %j',
    (comment) => {
      const card = show(notification({ type: NotificationType.EstimateRejected, comment }));

      expect(card.querySelector('.comment')).toBeNull();
      expect(visibleLines(card).some((line) => line.startsWith('"'))).toBe(false);
    },
  );

  it('keeps the number on one element of its own, so it never breaks', () => {
    const card = show(layoutNotifications()[0]);

    const number = [...card.querySelectorAll('*')].find((element) => text(element) === 'I-0004');
    expect(number, 'an element with only the number').toBeTruthy();
    expect(number!.classList.contains('number')).toBe(true);
  });

  it('tells the time in the given zone', () => {
    const inChicago = show(notification({ occurredAt: '2026-11-23T07:30:00Z' }));
    expect(visibleLines(inChicago).at(-1)).toBe('Today, 1:30 AM');

    const inLosAngeles = show(
      notification({ occurredAt: '2026-11-23T07:30:00Z' }),
      'America/Los_Angeles',
    );
    expect(visibleLines(inLosAngeles).at(-1)).toBe('Yesterday, 11:30 PM');
  });

  it('is plain text: no link, no button, nothing to tab to', () => {
    const card = show(layoutNotifications()[0]);

    expect(
      card.querySelectorAll('a, button, input, [tabindex], [role="button"], [role="link"]'),
    ).toHaveLength(0);
  });

  it('writes the amount of a large total with a thousands separator', () => {
    const card = show(notification({ total: 12345.6 }));

    expect(text(card)).toContain('· $12,345.60');
  });
});
