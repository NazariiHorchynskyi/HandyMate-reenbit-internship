import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  model,
  viewChild,
} from '@angular/core';
import { loopCopies, loopIndex, middleRow, rowAt, steppedIndex } from './time-wheel';

let nextId = 1;

/** With no `scrollend` event (older Safari), a wheel is taken as stopped this long after its last scroll. */
const SCROLL_SETTLE_MS = 120;

/** The rows painted on each side of the middle one: more than a column shows, at five rows or three. */
const PAINTED_ROWS = 4;

/** A row of the list: the option it shows, and whether it is the copy a screen reader reads (the middle one). */
interface WheelRow {
  readonly index: number;
  readonly text: string;
  readonly live: boolean;
}

/**
 * One wheel of the time dialog (BUG-014, decisions B2 and C2; layout `time_dialog_start`): a `role="listbox"` named by
 * `label` ("Hour", "Minute", "AM or PM") whose middle row is the chosen option (`aria-selected`, on the light blue band
 * the time field draws behind the wheels).
 *
 * - **Scroll:** CSS scroll snap stops it on a row; when it stops (`scrollend`, or `SCROLL_SETTLE_MS` after the last
 *   `scroll` where there is none) the middle row becomes `selected` (`rowAt` in `time-wheel.ts`).
 * - **Loop** (hours and minutes): the options are rendered `loopCopies` times (about 120 rows each side of the middle
 *   copy, so a fast fling never runs off an end); a stop outside the middle copy is moved to the
 *   same row of the middle copy without animation, so 59 is followed by 00 both ways. Only the middle copy is read by a
 *   screen reader. The AM or PM wheel has its two rows only.
 * - **Tap** on a row chooses it and scrolls it to the middle. **Keys:** ↑ and ↓ one row, Page Up and Page Down
 *   `pageStep` rows, Home and End the first and last option. The row a tap or a key scrolls to is kept until the wheel
 *   stops: OK during that scroll, or the next key, goes from it, not from a row passing by.
 * - **A finger on the wheel:** nothing is settled or re-centred while it holds the list; it settles when it lets go.
 * - **The look follows the scroll:** each row near the middle gets `--wheel-distance`, how many rows (0 to 1) it is from
 *   the middle of the column, on every scroll. The number on the band is full size, dark and bold, and it shrinks, greys
 *   and thins as it moves off, so nothing pops in when the wheel stops.
 * - jsdom has no layout (every row is 0 high): there the wheel only follows taps and keys, and scrolls nothing.
 */
@Component({
  selector: 'app-wheel',
  template: `
    <ul
      #list
      class="wheel"
      role="listbox"
      tabindex="0"
      [attr.aria-label]="label()"
      [attr.aria-activedescendant]="optionId(selected())"
      [attr.data-picker-focus]="pickerFocus() ? '' : null"
      (keydown)="onKeydown($event)"
      (click)="onClick($event)"
      (scroll)="onScroll()"
      (scrollend)="settle()"
      (pointerdown)="hold()"
      (touchstart)="hold()"
      (touchend)="release()"
      (touchcancel)="release()"
    >
      @for (row of rows(); track $index) {
        @if (row.live) {
          <li
            class="row"
            role="option"
            [id]="optionId(row.index)"
            [attr.data-row]="$index"
            [attr.aria-selected]="row.index === selected()"
            [class.chosen]="row.index === selected()"
          >
            <span class="digit">{{ row.text }}</span>
          </li>
        } @else {
          <li
            class="row"
            role="presentation"
            aria-hidden="true"
            [attr.data-row]="$index"
            [class.chosen]="row.index === selected()"
          >
            <span class="digit">{{ row.text }}</span>
          </li>
        }
      }
    </ul>
  `,
  styleUrl: './wheel.scss',
  // A finger or the mouse button can be let go outside the list.
  host: {
    '(document:pointerup)': 'releasePointer($event)',
    '(document:pointercancel)': 'releasePointer($event)',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Wheel {
  /** The wheel's name for a screen reader: "Hour", "Minute", "AM or PM". */
  readonly label = input.required<string>();
  /** The options top to bottom. */
  readonly options = input.required<readonly string[]>();
  /** It goes round (hours and minutes): the last option is followed by the first. */
  readonly loop = input(false);
  /** How many rows Page Up and Page Down move. */
  readonly pageStep = input(5);
  /** The dialog's focus goes to this wheel when it opens (the Hour wheel). */
  readonly pickerFocus = input(false);
  /** The index of the chosen option: the row in the middle. */
  readonly selected = model.required<number>();

  private readonly idPrefix = `app-wheel-${nextId++}`;
  private readonly list = viewChild.required<ElementRef<HTMLUListElement>>('list');
  private settleTimer: ReturnType<typeof setTimeout> | undefined;
  /** The row a tap or a key is scrolling to, until the wheel stops there. */
  private pendingRow: number | null = null;
  /** A finger (or the mouse button) is on the list: it is not settled or re-centred under it. */
  private holding = false;

  protected readonly rows = computed<readonly WheelRow[]>(() => {
    const options = this.options();
    if (!this.loop()) {
      return options.map((text, index) => ({ index, text, live: true }));
    }
    const copies = loopCopies(options.length);
    const middle = Math.floor(copies / 2);
    return Array.from({ length: copies }, (_, copy) => copy).flatMap((copy) =>
      options.map((text, index) => ({ index, text, live: copy === middle })),
    );
  });

  constructor() {
    afterNextRender(() => this.scrollToRow(this.homeRow(this.selected()), 'instant'));
    inject(DestroyRef).onDestroy(() => clearTimeout(this.settleTimer));
  }

  protected optionId(index: number): string {
    return `${this.idPrefix}-${index}`;
  }

  /** A tap on a row: it is chosen and scrolls to the middle (a looping wheel is re-centred when it stops). */
  protected onClick(event: MouseEvent): void {
    const row = (event.target as Element | null)?.closest('[data-row]');
    if (!row) {
      return;
    }
    const rowIndex = Number(row.getAttribute('data-row'));
    this.selected.set(this.loop() ? loopIndex(rowIndex, this.options().length) : rowIndex);
    this.scrollTowards(rowIndex);
  }

  protected onKeydown(event: KeyboardEvent): void {
    const count = this.options().length;
    const current = this.selected();
    let step = 0;
    let jump: number | null = null;
    switch (event.key) {
      case 'ArrowUp':
        step = -1;
        break;
      case 'ArrowDown':
        step = 1;
        break;
      case 'PageUp':
        step = -this.pageStep();
        break;
      case 'PageDown':
        step = this.pageStep();
        break;
      case 'Home':
        jump = 0;
        break;
      case 'End':
        jump = count - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    if (jump !== null) {
      this.selected.set(jump);
      this.scrollTowards(this.homeRow(jump));
      return;
    }
    const next = steppedIndex(current, step, count, this.loop());
    this.selected.set(next);
    if (!this.loop()) {
      this.scrollTowards(next);
      return;
    }
    // A looping wheel scrolls on past its end (59 to the 00 under it) and is re-centred when it stops. It steps from
    // the row it is going to or is at now, so a second key before the re-centring keeps going the same way.
    let target = this.currentRow(current) + step;
    if (target < 0 || target >= this.rows().length) {
      const home = this.homeRow(current);
      this.scrollToRow(home, 'instant');
      target = home + step;
    }
    this.scrollTowards(target);
  }

  protected hold(): void {
    this.holding = true;
    // The finger takes over from a tap's or a key's scroll.
    this.pendingRow = null;
    clearTimeout(this.settleTimer);
  }

  /**
   * The mouse or a pen let go. A touch pointer is left to `touchend`: the browser cancels it as soon as it takes over
   * the scroll, while the finger is still on the wheel.
   */
  protected releasePointer(event: PointerEvent): void {
    if (event.pointerType !== 'touch') {
      this.release();
    }
  }

  protected release(): void {
    if (!this.holding) {
      return;
    }
    this.holding = false;
    // With `scrollend` the browser says when the coasting stops; without it the timer does.
    if (!('onscrollend' in window)) {
      this.restartSettleTimer();
    }
  }

  protected onScroll(): void {
    this.paintRows();
    if ('onscrollend' in window || this.holding) {
      return;
    }
    this.restartSettleTimer();
  }

  /**
   * The wheel stopped: the middle row is chosen (or the row a tap or a key is scrolling to), and a looping wheel moves
   * back to its middle copy unseen. Nothing is settled while a finger holds the list. The time field also calls it on
   * OK, so a wheel still on its way gives its row, not the last one it stopped on.
   */
  settle(): void {
    clearTimeout(this.settleTimer);
    if (this.holding) {
      return;
    }
    const pending = this.pendingRow;
    this.pendingRow = null;
    const list = this.list().nativeElement;
    const height = this.rowHeight();
    if (height <= 0) {
      return;
    }
    if (pending !== null) {
      // A tap's or a key's scroll may still be on its way: its row is the one chosen.
      const index = this.loop() ? loopIndex(pending, this.options().length) : pending;
      this.selected.set(index);
      this.scrollToRow(this.homeRow(index), 'instant');
      return;
    }
    const row = rowAt(list.scrollTop, height, this.rows().length);
    const index = this.loop() ? loopIndex(row, this.options().length) : row;
    if (index !== this.selected()) {
      this.selected.set(index);
    }
    const home = this.homeRow(index);
    if (home !== row) {
      this.scrollToRow(home, 'instant');
    }
  }

  private restartSettleTimer(): void {
    clearTimeout(this.settleTimer);
    this.settleTimer = setTimeout(() => this.settle(), SCROLL_SETTLE_MS);
  }

  /** Scrolls to `row` as a tap or a key does, and keeps it as the row the wheel is going to. */
  private scrollTowards(row: number): void {
    this.pendingRow = row;
    this.scrollToRow(row, 'auto');
  }

  /**
   * The row a looping wheel is at for option `index`: the row a tap or a key is scrolling to, else the row in the
   * middle now when it shows that option, else its row in the middle copy.
   */
  private currentRow(index: number): number {
    if (this.pendingRow !== null) {
      return this.pendingRow;
    }
    const height = this.rowHeight();
    if (height > 0) {
      const row = rowAt(this.list().nativeElement.scrollTop, height, this.rows().length);
      if (loopIndex(row, this.options().length) === index) {
        return row;
      }
    }
    return this.homeRow(index);
  }

  /** The row an option rests on: in the middle copy of a looping wheel. */
  private homeRow(index: number): number {
    return this.loop() ? middleRow(index, this.options().length) : index;
  }

  private rowHeight(): number {
    return this.list().nativeElement.querySelector('li')?.getBoundingClientRect().height ?? 0;
  }

  /** Scrolls row `row` to the middle: `auto` follows the CSS (smooth unless reduced motion), `instant` never animates. */
  private scrollToRow(row: number, behavior: ScrollBehavior): void {
    const height = this.rowHeight();
    const list = this.list().nativeElement;
    if (height <= 0 || typeof list.scrollTo !== 'function') {
      return;
    }
    list.scrollTo({ top: row * height, behavior });
    // An instant scroll may fire no `scroll` the rows could follow (a re-centring, the opening).
    if (behavior === 'instant') {
      this.paintRows();
    }
  }

  /**
   * Gives each row near the middle its distance from the middle of the column, in rows from 0 to 1
   * (`--wheel-distance`): the CSS sizes, colours and weights its number by it. Rows further away keep 1 from the CSS.
   */
  private paintRows(): void {
    const height = this.rowHeight();
    if (height <= 0) {
      return;
    }
    const rows = this.list().nativeElement.children;
    const middle = this.list().nativeElement.scrollTop / height;
    const first = Math.max(0, Math.floor(middle) - PAINTED_ROWS);
    const last = Math.min(rows.length - 1, Math.ceil(middle) + PAINTED_ROWS);
    for (let i = first; i <= last; i++) {
      const distance = Math.min(1, Math.abs(i - middle));
      (rows[i] as HTMLElement).style.setProperty('--wheel-distance', distance.toFixed(3));
    }
  }
}
