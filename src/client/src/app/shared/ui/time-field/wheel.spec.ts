import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { WheelScrolls, stubWheelLayout } from './time-field.testing';
import { HOUR_ROWS, PERIOD_ROWS, loopCopies, middleRow } from './time-wheel';
import { Wheel } from './wheel';

@Component({
  imports: [Wheel],
  template: `
    <app-wheel label="Hour" [options]="hours" [loop]="true" [(selected)]="hour" />
    <app-wheel label="AM or PM" [options]="periods" [(selected)]="period" />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly hours = HOUR_ROWS;
  readonly periods = PERIOD_ROWS;
  readonly hour = signal(7);
  readonly period = signal(0);
}

/** One row of the wheels, as a phone lays it out. */
const ROW = 44;
/** The first row of the Hour wheel's middle copy ("1"): the copy it rests on. */
const M = middleRow(0, 12);
/** The last row of the Hour wheel ("12", in its last copy). */
const LAST = loopCopies(12) * 12 - 1;

/*
 * The scroll path of a wheel (BUG-014, decision C2): jsdom lays nothing out, so `stubWheelLayout` makes each row 44 px
 * high and gives each list a `scrollTop` and a recording `scrollTo`, before the wheels render. The tests stop a wheel
 * by setting `scrollTop` and firing `scrollend`, or a `scroll` and the timer where a browser has no `scrollend`.
 */
describe('Wheel scrolling', () => {
  let fixture: ComponentFixture<Host>;
  let scrolls: WheelScrolls;
  let restore: () => void;

  afterEach(() => {
    vi.useRealTimers();
    restore();
    (fixture?.nativeElement as HTMLElement | undefined)?.remove();
  });

  /** Renders the wheels; with `smoothLands: false` a smooth scroll is still on its way when the test goes on. */
  async function render(smoothLands = true): Promise<void> {
    ({ scrolls, restore } = stubWheelLayout(ROW, { smoothLands }));
    fixture = TestBed.createComponent(Host);
    document.body.appendChild(fixture.nativeElement as HTMLElement);
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function wheel(name: string): HTMLElement {
    return (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(
      `[role="listbox"][aria-label="${name}"]`,
    )!;
  }

  function hourWheel(): Wheel {
    return fixture.debugElement.children[0].injector.get(Wheel);
  }

  function chosen(name: string): string {
    return wheel(name).querySelector('[aria-selected="true"]')?.textContent?.trim() ?? '';
  }

  function lastScroll(name: string): ScrollToOptions | undefined {
    return scrolls.get(name)?.at(-1);
  }

  async function stop(name: string, scrollTop: number, event = 'scrollend'): Promise<void> {
    wheel(name).scrollTop = scrollTop;
    wheel(name).dispatchEvent(new Event(event));
    fixture.detectChanges();
    await fixture.whenStable();
  }

  async function press(name: string, key: string): Promise<void> {
    wheel(name).dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
    );
    fixture.detectChanges();
    await fixture.whenStable();
  }

  /** Hides `onscrollend` for a test of a browser without the event; returns what puts it back. */
  function withoutScrollend(): () => void {
    const descriptor = Object.getOwnPropertyDescriptor(window, 'onscrollend');
    delete (window as unknown as Record<string, unknown>)['onscrollend'];
    expect('onscrollend' in window).toBe(false);
    return () => {
      if (descriptor) {
        Object.defineProperty(window, 'onscrollend', descriptor);
      }
    };
  }

  it("opens scrolled to its value's row: the middle copy of a looping wheel, the row itself on AM or PM", async () => {
    await render();

    expect(scrolls.get('Hour')).toEqual([{ top: (M + 7) * ROW, behavior: 'instant' }]);
    expect(scrolls.get('AM or PM')).toEqual([{ top: 0, behavior: 'instant' }]);
    expect(chosen('Hour')).toBe('8');
  });

  /** The `--wheel-distance` the wheel gave a row (by its place in the list), or '' for none. */
  function distance(name: string, row: number): string {
    return (wheel(name).children[row] as HTMLElement).style.getPropertyValue('--wheel-distance');
  }

  it('gives the rows near the middle their distance from it on opening and on every scroll, so the look follows the finger', async () => {
    await render();

    // Opened on "8" of the middle copy: it is on the band, its neighbours a row away.
    expect(distance('Hour', M + 7)).toBe('0.000');
    expect(distance('Hour', M + 6)).toBe('1.000');
    expect(distance('Hour', M + 8)).toBe('1.000');

    // Half way to "9": both are half a row from the middle, and nothing is chosen yet.
    wheel('Hour').scrollTop = (M + 7.5) * ROW;
    wheel('Hour').dispatchEvent(new Event('scroll'));

    expect(distance('Hour', M + 7)).toBe('0.500');
    expect(distance('Hour', M + 8)).toBe('0.500');
    expect(distance('Hour', M + 9)).toBe('1.000');
    expect(chosen('Hour')).toBe('8');
  });

  it('paints the rows again after an unseen re-centring, which fires no scroll', async () => {
    await render();

    // A stop on "3" in the first copy moves the wheel to the "3" of the middle copy.
    await stop('Hour', 2 * ROW);

    expect(distance('Hour', M + 2)).toBe('0.000');
  });

  it('chooses the middle row when a looping wheel stops, and moves it back to the middle copy unseen', async () => {
    await render();

    // Row 2 of the first copy: "3".
    await stop('Hour', 2 * ROW);

    expect(fixture.componentInstance.hour()).toBe(2);
    expect(chosen('Hour')).toBe('3');
    expect(lastScroll('Hour')).toEqual({ top: (M + 2) * ROW, behavior: 'instant' });
    expect(wheel('Hour').scrollTop).toBe((M + 2) * ROW);
  });

  it('has rows enough on both sides that a fling never runs off its ends: about 120 rows each way', () => {
    expect(loopCopies(12)).toBe(21);
    expect(loopCopies(60)).toBe(5);
    expect(M).toBeGreaterThanOrEqual(120);
  });

  it('goes round: a stop in the last copy is the same option, moved back to the middle copy', async () => {
    await render();

    // The last row of the last copy: "12".
    await stop('Hour', LAST * ROW);

    expect(chosen('Hour')).toBe('12');
    expect(wheel('Hour').scrollTop).toBe((M + 11) * ROW);
  });

  it('settles a stop between two rows on the nearest, and leaves a stop in the middle copy where it is', async () => {
    await render();
    const before = scrolls.get('Hour')!.length;

    await stop('Hour', (M + 3) * ROW + 20);

    expect(chosen('Hour')).toBe('4');
    expect(scrolls.get('Hour')).toHaveLength(before);
  });

  it('chooses the row of a wheel with no loop and moves nothing', async () => {
    await render();
    const before = scrolls.get('AM or PM')!.length;

    await stop('AM or PM', ROW);

    expect(fixture.componentInstance.period()).toBe(1);
    expect(chosen('AM or PM')).toBe('PM');
    expect(scrolls.get('AM or PM')).toHaveLength(before);
  });

  it('with no scrollend, settles 120 ms after the last scroll', async () => {
    await render();
    const putBack = withoutScrollend();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      await stop('Hour', 2 * ROW, 'scroll');
      vi.advanceTimersByTime(100);
      await stop('Hour', 3 * ROW, 'scroll');
      vi.advanceTimersByTime(119);
      expect(fixture.componentInstance.hour()).toBe(7);

      vi.advanceTimersByTime(1);
      fixture.detectChanges();

      expect(fixture.componentInstance.hour()).toBe(3);
      expect(chosen('Hour')).toBe('4');
      expect(wheel('Hour').scrollTop).toBe((M + 3) * ROW);
    } finally {
      putBack();
    }
  });

  it('with no scrollend, settles and re-centres nothing while a finger holds the wheel, and settles when it lets go', async () => {
    await render();
    const putBack = withoutScrollend();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      wheel('Hour').dispatchEvent(new Event('pointerdown', { bubbles: true }));
      await stop('Hour', 2 * ROW, 'scroll');
      vi.advanceTimersByTime(500);
      hourWheel().settle();

      expect(fixture.componentInstance.hour()).toBe(7);
      expect(wheel('Hour').scrollTop).toBe(2 * ROW);

      document.dispatchEvent(new Event('pointerup'));
      vi.advanceTimersByTime(119);
      expect(fixture.componentInstance.hour()).toBe(7);
      vi.advanceTimersByTime(1);
      fixture.detectChanges();

      expect(fixture.componentInstance.hour()).toBe(2);
      expect(chosen('Hour')).toBe('3');
      expect(wheel('Hour').scrollTop).toBe((M + 2) * ROW);
    } finally {
      putBack();
    }
  });

  it('takes the row on the band when settle() is called before the wheel stops (OK while it coasts)', async () => {
    await render();
    wheel('Hour').scrollTop = (M + 4) * ROW;

    hourWheel().settle();
    fixture.detectChanges();

    expect(fixture.componentInstance.hour()).toBe(4);
    expect(chosen('Hour')).toBe('5');
  });

  it('keeps the tapped row while its scroll is on its way: settle() then gives it, not a row passing by', async () => {
    await render(false);
    // The "10" of the middle copy.
    const tapped = wheel('Hour').querySelector<HTMLElement>(`[data-row="${M + 9}"]`)!;
    tapped.click();
    fixture.detectChanges();
    // Halfway through the smooth scroll, between "4" and "5" of the middle copy.
    wheel('Hour').scrollTop = (M + 3.5) * ROW;

    hourWheel().settle();
    fixture.detectChanges();

    expect(fixture.componentInstance.hour()).toBe(9);
    expect(chosen('Hour')).toBe('10');
    expect(lastScroll('Hour')).toEqual({ top: (M + 9) * ROW, behavior: 'instant' });
  });

  it('steps on past the 12 → 1 seam with a second key before the re-centring, not back through a whole copy', async () => {
    await render(false);
    fixture.componentInstance.hour.set(11);
    fixture.detectChanges();
    await stop('Hour', (M + 11) * ROW);

    await press('Hour', 'ArrowDown');
    expect(lastScroll('Hour')).toEqual({ top: (M + 12) * ROW, behavior: 'auto' });
    expect(chosen('Hour')).toBe('1');

    await press('Hour', 'ArrowDown');

    expect(lastScroll('Hour')).toEqual({ top: (M + 13) * ROW, behavior: 'auto' });
    expect(chosen('Hour')).toBe('2');
  });
});
