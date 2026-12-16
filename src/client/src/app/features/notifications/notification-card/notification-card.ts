import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { NotificationResponse } from '../../../api/generated/api-client';

/** Stub (6.7-T2 tests first): one notification as a plain card. */
@Component({
  selector: 'app-notification-card',
  template: '',
  styleUrl: './notification-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotificationCard {
  readonly notification = input.required<NotificationResponse>();
  readonly today = input.required<string>();
  readonly timeZone = input<string | undefined>(undefined);
}
