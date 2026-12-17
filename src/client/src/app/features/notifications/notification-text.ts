import { NotificationResponse } from '../../api/generated/api-client';
import { VisitNow } from '../../shared/time/visit-now';

/** Stub (6.7-T2 tests first): what a card says, in parts. */
export interface NotificationSentence {
  readonly lead: string;
  readonly number: string;
  readonly total: string;
}

// Stub (6.7-T2 tests first): the notification is not used yet.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function notificationSentenceOf(_notification: NotificationResponse): NotificationSentence {
  return { lead: '', number: '', total: '' };
}

// Stub (6.7-T2 tests first): the sentence is not used yet.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function notificationSentenceText(_sentence: NotificationSentence): string {
  return '';
}

// Stub (6.7-T2 tests first): the time is not used yet.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function notificationTimeOf(_occurredAt: string, _now: VisitNow, _zone?: string): string {
  return '';
}
