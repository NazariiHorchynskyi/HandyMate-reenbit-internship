import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  input,
  output,
  viewChild,
} from '@angular/core';
import { formatDate, formatTimeRange } from '../../../shared/formatting/formatting';
import { CreateVisitRequest } from '../../../api/generated/api-client';

/** At most this many Visits on a new Job; Add visit goes away after the last one. */
export const MAX_VISITS = 5;

/**
 * Visits by date, then by start time. `yyyy-MM-dd` and `HH:mm:ss` order correctly as plain strings, so they are
 * compared with `<` and `>`, never with a locale's collation.
 */
export function compareVisits(a: CreateVisitRequest, b: CreateVisitRequest): number {
  // The generated type allows `undefined` (the API reads a missing field as an error); the Add visit sheet always sets all.
  const [aDate, bDate] = [a.date ?? '', b.date ?? ''];
  if (aDate !== bDate) {
    return aDate < bDate ? -1 : 1;
  }
  const [aStart, bStart] = [a.startTime ?? '', b.startTime ?? ''];
  if (aStart !== bStart) {
    return aStart < bStart ? -1 : 1;
  }
  return 0;
}

/**
 * The Visits part of the New job form (Design Notes 3.1-T2c and 3.3-T2b): the Visits as Visit cards, sorted by date,
 * then start time (`compareVisits`, a stable sort: Visits that tie keep the order they are given in), and **Add visit**
 * below them until there are `MAX_VISITS`. A tap on Add visit emits `addPressed`; the form opens the Add visit sheet.
 * A tap on a card emits `opened` with the Visit's index in `visits`; the form opens Edit visit. `readOnly` hides Add
 * visit, and the page passes it on to the Visit sheet's `locked`. Story 3.3 extends this component; it must not
 * create another.
 */
@Component({
  selector: 'app-visits-part',
  templateUrl: './visits-part.html',
  styleUrl: './visits-part.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VisitsPart {
  readonly visits = input.required<readonly CreateVisitRequest[]>();
  /** The id of the error under the part, for the Add visit button's `aria-describedby` while `invalid`. */
  readonly errorId = input<string>();
  /** The error under the part shows. */
  readonly invalid = input(false);
  /**
   * Every Visit is view only (a Completed or Canceled Job): no Add visit; the page passes it on to the Visit sheet's
   * `locked`. Stub for 3.3-T2b; 3.3-T2c builds it.
   */
  readonly readOnly = input(false);

  readonly addPressed = output<void>();
  /**
   * A card was tapped: the index of its Visit in `visits` (not its place on screen, which is sorted), to open in the
   * Visit sheet. Stub for 3.3-T2b; 3.3-T2c builds it.
   */
  readonly opened = output<number>();

  private readonly addButton = viewChild<ElementRef<HTMLButtonElement>>('addButton');

  protected readonly cards = computed(() =>
    this.visits().map((visit) => ({
      visit,
      when: `${formatDate(visit.date ?? '')}, ${formatTimeRange(visit.startTime ?? '', visit.endTime ?? '')}`,
    })),
  );
  protected readonly canAdd = computed(() => this.visits().length < MAX_VISITS);

  /** Moves the focus to Add visit (the first error, or back from the Add visit sheet). */
  focus(): void {
    this.addButton()?.nativeElement.focus();
  }
}
