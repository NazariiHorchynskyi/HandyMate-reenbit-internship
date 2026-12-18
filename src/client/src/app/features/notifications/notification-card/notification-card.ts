import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { NotificationResponse, NotificationType } from '../../../api/generated/api-client';
import { notificationSentenceOf, notificationTimeOf } from '../notification-text';

/**
 * One notification (Story 6.7, Design Note 6.7-T2, section 2, step 6; `layouts/notifications/notifications_list_360.png`):
 * plain text, not a link or a button. The sentence ("Dana Pryor rejected invoice I-0004 · $187.43", the number never
 * broken over two lines), the Job title, for a rejection the Customer's comment in quotes on one line (the whole text
 * is in the DOM; CSS cuts it with "…"), and when it happened in the Provider's time zone against `today`.
 */
@Component({
  selector: 'app-notification-card',
  template: `
    <div class="sentence">
      {{ sentence().lead }} <span class="number">{{ sentence().number }}</span> ·
      {{ sentence().total }}
    </div>
    <div class="job">{{ notification().jobTitle }}</div>
    @if (comment(); as quoted) {
      <div class="comment">"{{ quoted }}"</div>
    }
    <div class="time">{{ time() }}</div>
  `,
  styleUrl: './notification-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotificationCard {
  readonly notification = input.required<NotificationResponse>();
  /** The Provider's date today, `yyyy-MM-dd`. */
  readonly today = input.required<string>();
  /** The Provider's IANA time zone; the browser's when there is none. */
  readonly timeZone = input<string | undefined>(undefined);

  protected readonly sentence = computed(() => notificationSentenceOf(this.notification()));
  protected readonly time = computed(() =>
    notificationTimeOf(
      this.notification().occurredAt,
      { date: this.today(), time: '' },
      this.timeZone(),
    ),
  );

  /** The comment of a rejection on one line (line breaks are spaces); none for an approval, a payment or a blank one. */
  protected readonly comment = computed(() => {
    const { type, comment } = this.notification();
    const rejected =
      type === NotificationType.EstimateRejected || type === NotificationType.InvoiceRejected;
    return rejected ? (comment ?? '').replace(/\s+/g, ' ').trim() : '';
  });
}
