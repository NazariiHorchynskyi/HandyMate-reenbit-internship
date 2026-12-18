import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { CreateVisitRequest } from '../../../api/generated/api-client';
import { VisitCard } from '../visit-card/visit-card';
import { visitViewOf } from '../visit-rules';
import { VisitView } from '../visit-view';

/** At most this many Visits on a new Job; Add visit goes away after the last one. */
export const MAX_VISITS = 5;

/**
 * Visits by date, then by start time. `yyyy-MM-dd` and `HH:mm:ss` order correctly as plain strings, so they are
 * compared with `<` and `>`, never with a locale's collation.
 */
export function compareVisits(a: CreateVisitRequest, b: CreateVisitRequest): number {
  // The generated type allows `undefined` (the API reads a missing field as an error); the Visit sheet always sets all.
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
 * The Visits part of the New job form and the Job screen (Design Notes 3.1-T2c, 3.3-T2b and 3.3-T2c): the Visits as
 * Visit cards, sorted by date, then start time (`compareVisits`, a stable sort: Visits that tie keep the order they are
 * given in), and **Add visit** below them until there are `MAX_VISITS`. A tap on Add visit emits `addPressed`; the
 * form opens New visit. A tap on a card emits `opened` with the Visit's index in `visits`; the form opens Edit visit
 * (or the view-only sheet). `readOnly` hides Add visit, and the page passes it on to the Visit sheet's `locked`.
 */
@Component({
  selector: 'app-visits-part',
  imports: [VisitCard],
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
   * `locked`.
   */
  readonly readOnly = input(false);

  readonly addPressed = output<void>();
  /**
   * A card was tapped: the index of its Visit in `visits` (not its place on screen, which is sorted), to open in the
   * Visit sheet.
   */
  readonly opened = output<number>();

  private readonly addButton = viewChild<ElementRef<HTMLButtonElement>>('addButton');
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /** Each Visit with its index in `visits`, in the order shown (`Array.prototype.sort` is stable). */
  protected readonly cards = computed(() =>
    this.visits()
      .map((request, index): { index: number; visit: VisitView } => ({
        index,
        visit: visitViewOf(request),
      }))
      .sort((a, b) => compareVisits(a.visit, b.visit)),
  );
  protected readonly canAdd = computed(() => !this.readOnly() && this.visits().length < MAX_VISITS);

  /**
   * Moves the focus to the card of the Visit at `visitIndex` in `visits` (back from Edit visit), else to Add visit (the
   * first error, or back from Add visit), or to the first card when Add visit is not shown (5 Visits, or `readOnly`).
   */
  focus(visitIndex?: number): void {
    const card =
      visitIndex === undefined
        ? null
        : this.host.querySelector<HTMLElement>(`[data-visit-index="${visitIndex}"] button`);
    const target =
      card ?? this.addButton()?.nativeElement ?? this.host.querySelector<HTMLElement>('button');
    target?.focus();
  }
}
