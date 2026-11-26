import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { CreateVisitRequest } from '../../../api/generated/api-client';

/**
 * The Visit sheet (Story 3.3, Design Note 3.3-T2b, decision B1): one sheet for Add visit (`visit` is `null`), Edit
 * visit and view only (a Visit that is over, as `JobRules.IsVisitLocked`, or any Visit while `locked`). Date (today
 * by default, no earlier day), Start time, End time (earlier than the start is the next day) and Purpose, with ✕,
 * Cancel and Save, and Delete visit with `canDelete`.
 *
 * - `saved`: a valid Visit as the request takes it (`yyyy-MM-dd`, `HH:mm:ss`, trimmed Purpose);
 * - `deleted`: Delete in "Delete this visit?";
 * - `closed`: ✕ or Cancel with no changes, or Discard.
 *
 * Stub for 3.3-T2b; 3.3-T2c builds it.
 */
@Component({
  selector: 'app-visit-sheet',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VisitSheet {
  /** The Visit to edit or view; `null` for Add visit. */
  readonly visit = input<CreateVisitRequest | null>(null);
  /** Delete visit shows (not on the only Visit of a Job). */
  readonly canDelete = input(false);
  /** Every Visit is view only (a Completed or Canceled Job). */
  readonly locked = input(false);

  readonly saved = output<CreateVisitRequest>();
  readonly deleted = output<void>();
  readonly closed = output<void>();
}
