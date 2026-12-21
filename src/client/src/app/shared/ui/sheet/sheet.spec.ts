import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Sheet } from './sheet';

@Component({
  imports: [Sheet],
  template: `
    <button id="opener" type="button" (click)="open.set(true)">Open</button>
    @if (open()) {
      <app-sheet
        heading="New thing"
        [dirty]="dirty()"
        [compact]="compact()"
        [titleAtStart]="titleAtStart()"
        (closeRequested)="requests = requests + 1; reasons.push($event)"
      >
        <input id="first" aria-label="First" />
        <input id="second" aria-label="Second" />
        @if (withInitial()) {
          <input id="marked" aria-label="Marked" data-sheet-initial-focus />
        }
        <button appSheetFooter id="cancel" type="button">Cancel</button>
        <button appSheetFooter id="save" type="button">Save</button>
      </app-sheet>
    }
    <button id="behind" type="button">Behind</button>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly open = signal(false);
  readonly dirty = signal(false);
  readonly withInitial = signal(false);
  readonly compact = signal(false);
  readonly titleAtStart = signal(false);
  requests = 0;
  readonly reasons: string[] = [];
}

describe('Sheet', () => {
  let fixture: ComponentFixture<Host>;

  beforeEach(() => {
    document.body.style.overflow = '';
  });

  async function openSheet(setup?: (host: Host) => void): Promise<void> {
    fixture = TestBed.createComponent(Host);
    // The element must be in the document for focus to work.
    document.body.appendChild(fixture.nativeElement);
    setup?.(fixture.componentInstance);
    fixture.detectChanges();
    const opener = el('#opener') as HTMLButtonElement;
    opener.focus();
    opener.click();
    await settle();
  }

  async function settle(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function el(selector: string): HTMLElement {
    return (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(selector)!;
  }

  function key(target: Element, key: string, shiftKey = false): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true });
    target.dispatchEvent(event);
    return event;
  }

  afterEach(() => {
    fixture.destroy();
    (fixture.nativeElement as HTMLElement).remove();
  });

  it('is a modal dialog labelled by its heading, with a body and a footer, and the focus on the first control', async () => {
    await openSheet();

    const dialog = el('[role="dialog"]');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    const title = el('h2');
    expect(title.textContent?.trim()).toBe('New thing');
    expect(dialog.getAttribute('aria-labelledby')).toBe(title.id);
    expect(el('.body #first')).not.toBeNull();
    expect(el('.footer #save')).not.toBeNull();
    expect(el('.body #save')).toBeNull();
    expect(document.activeElement).toBe(el('#first'));

    // Each sheet has its own title id.
    const other = TestBed.createComponent(Sheet);
    other.componentRef.setInput('heading', 'x');
    other.detectChanges();
    expect(other.nativeElement.querySelector('h2').id).not.toBe(title.id);
  });

  it('puts the focus on the content marked for it', async () => {
    await openSheet((host) => host.withInitial.set(true));

    expect(document.activeElement).toBe(el('#marked'));
  });

  describe('following the visual viewport', () => {
    class FakeViewport extends EventTarget {
      height = 500;
      offsetTop = 40;
    }

    let original: PropertyDescriptor | undefined;
    let viewport: FakeViewport;

    beforeEach(() => {
      original = Object.getOwnPropertyDescriptor(window, 'visualViewport');
      viewport = new FakeViewport();
      Object.defineProperty(window, 'visualViewport', { configurable: true, value: viewport });
    });

    afterEach(() => {
      if (original) {
        Object.defineProperty(window, 'visualViewport', original);
      } else {
        Reflect.deleteProperty(window, 'visualViewport');
      }
    });

    it('sets --sheet-height and --sheet-top on open, follows resize (the keyboard) and scroll, and when destroyed stops, removing exactly the listeners it added', async () => {
      const add = vi.spyOn(viewport, 'addEventListener');
      const remove = vi.spyOn(viewport, 'removeEventListener');
      await openSheet();
      const sheet = el('app-sheet');
      const style = (name: string) => sheet.style.getPropertyValue(name);
      expect(style('--sheet-height')).toBe('500px');
      expect(style('--sheet-top')).toBe('40px');

      viewport.height = 300;
      viewport.dispatchEvent(new Event('resize'));
      expect(style('--sheet-height')).toBe('300px');
      viewport.offsetTop = 120;
      viewport.dispatchEvent(new Event('scroll'));
      expect(style('--sheet-top')).toBe('120px');

      fixture.componentInstance.open.set(false);
      await settle();
      viewport.height = 200;
      viewport.offsetTop = 10;
      viewport.dispatchEvent(new Event('resize'));
      viewport.dispatchEvent(new Event('scroll'));

      expect(style('--sheet-height')).toBe('300px');
      expect(style('--sheet-top')).toBe('120px');
      expect(add.mock.calls.map((call) => call[0]).sort()).toEqual(['resize', 'scroll']);
      expect(remove.mock.calls.map((call) => [call[0], call[1]]).sort()).toEqual(
        add.mock.calls.map((call) => [call[0], call[1]]).sort(),
      );
    });
  });

  it('keeps the focus inside: wraps Tab and Shift+Tab at the ends, skips disabled controls, leaves other keys alone, and pulls back a focus that lands on the page behind', async () => {
    await openSheet();
    el('#first').focus();
    expect(key(el('#first'), 'Tab').defaultPrevented).toBe(false);
    expect(key(el('#first'), 'Tab', true).defaultPrevented).toBe(false);
    expect(key(el('#first'), 'a').defaultPrevented).toBe(false);
    expect(fixture.componentInstance.requests).toBe(0);

    el('#save').focus();
    expect(key(el('#save'), 'Tab').defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(el('.close'));
    expect(key(el('.close'), 'Tab', true).defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(el('#save'));
    el('[role="dialog"]').focus();
    key(el('[role="dialog"]'), 'Tab', true);
    expect(document.activeElement).toBe(el('#save'));

    (el('#save') as HTMLButtonElement).disabled = true;
    el('#cancel').focus();
    key(el('#cancel'), 'Tab');
    expect(document.activeElement).toBe(el('.close'));

    el('#behind').focus();
    expect(el('[role="dialog"]').contains(document.activeElement)).toBe(true);
  });

  describe('closing', () => {
    it('asks to close on Esc, ✕ (named for screen readers) and the scrim, closes nothing itself, and when the host closes it the page scrolls again and the opener gets the focus back', async () => {
      await openSheet();
      expect(document.body.style.overflow).toBe('hidden');

      expect(key(el('#first'), 'Escape').defaultPrevented).toBe(true);
      expect(fixture.componentInstance.requests).toBe(1);
      expect(el('.close').getAttribute('aria-label')).toBe('Close');
      el('.close').click();
      el('.scrim').click();
      expect(fixture.componentInstance.requests).toBe(3);
      await settle();
      expect(el('app-sheet')).not.toBeNull();

      fixture.componentInstance.open.set(false);
      await settle();
      expect(document.body.style.overflow).toBe('');
      expect(document.activeElement).toBe(el('#opener'));
    });

    it('ignores the scrim when something is typed, but not Esc or ✕', async () => {
      await openSheet((host) => host.dirty.set(true));

      el('.scrim').click();
      expect(fixture.componentInstance.requests).toBe(0);

      key(el('#first'), 'Escape');
      el('.close').click();
      expect(fixture.componentInstance.requests).toBe(2);
    });
  });

  describe('titleAtStart (Design Note 4.8-T2)', () => {
    it('marks only a compact sheet for the larger title, still on the left (the Reject sheet)', async () => {
      await openSheet((host) => {
        host.compact.set(true);
        host.titleAtStart.set(true);
      });
      expect(el('app-sheet').classList.contains('title-at-start')).toBe(true);
      const title = getComputedStyle(el('.header h2'));
      expect(title.fontSize, '22 px').toBe('var(--typography-title-font-size)');
      expect(title.textAlign, 'on the left').toBe('start');
      fixture.destroy();
      document.body.innerHTML = '';

      await openSheet((host) => host.compact.set(true));
      expect(el('app-sheet').classList.contains('title-at-start')).toBe(false);
      fixture.destroy();
      document.body.innerHTML = '';

      await openSheet((host) => host.titleAtStart.set(true));
      expect(el('app-sheet').classList.contains('title-at-start')).toBe(false);
    });
  });

  describe('compact', () => {
    const DIALOG_HEIGHT = 300;

    beforeEach(() => vi.useFakeTimers({ toFake: ['Date'] }));

    afterEach(() => {
      vi.useRealTimers();
      Reflect.deleteProperty(window, 'matchMedia');
    });

    async function openCompact(compact = true): Promise<void> {
      vi.useRealTimers();
      await openSheet((host) => host.compact.set(compact));
      vi.useFakeTimers({ toFake: ['Date'] });
      Object.defineProperty(el('[role="dialog"]'), 'offsetHeight', {
        configurable: true,
        value: DIALOG_HEIGHT,
      });
    }

    function pointer(
      target: EventTarget,
      type: string,
      clientY: number,
      pointerType = 'touch',
    ): void {
      target.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          pointerId: 7,
          pointerType,
          clientY,
        }),
      );
    }

    /** A swipe down by `dy` px that takes `ms` ms, from `start`; ends with the finger up unless `end` is false. */
    function swipe(start: Element, dy: number, ms: number, pointerType = 'touch'): void {
      pointer(start, 'pointerdown', 100, pointerType);
      vi.advanceTimersByTime(ms);
      pointer(document, 'pointermove', 100 + dy, pointerType);
      pointer(document, 'pointerup', 100 + dy, pointerType);
    }

    function offset(): string {
      return el('[role="dialog"]').style.transform;
    }

    it('has the content height only when asked for, and no grab handle', async () => {
      await openCompact();
      expect(el('app-sheet').classList.contains('compact')).toBe(true);
      expect(el('.handle')).toBeNull();
      expect(el('.top .header h2')?.textContent?.trim()).toBe('New thing');
      expect(el('.top').firstElementChild).toBe(el('.header'));
    });

    // BUG-036: one rule for every title, on the left and bold (DESIGN.md "Title alignment"). jsdom draws nothing and
    // keeps `var(…)` as written, so this reads the declared styles; where the title sits beside ✕ is checked by hand.
    it('has its title on the left and bold, as every other sheet (BUG-036)', async () => {
      await openCompact();

      const title = getComputedStyle(el('.header h2'));
      expect(title.textAlign, 'on the left').toBe('start');
      expect(title.fontWeight, 'bold').toBe('700');
      expect(title.fontSize, '18 px, as before').toBe('var(--typography-body-strong-font-size)');
      const header = getComputedStyle(el('.header'));
      expect(header.justifyContent, 'the header starts at the start').toBe('flex-start');
      expect(header.getPropertyValue('padding-inline'), 'room for ✕ at the end').toBe(
        'var(--spacing-4) calc(var(--spacing-tap-target) + var(--spacing-2))',
      );
    });

    it('is unchanged by default: no gesture', async () => {
      await openCompact(false);
      expect(el('app-sheet').classList.contains('compact')).toBe(false);

      pointer(el('h2'), 'pointerdown', 100);
      pointer(document, 'pointermove', 250);
      expect(offset()).toBe('');
      pointer(document, 'pointerup', 250);
      expect(fixture.componentInstance.requests).toBe(0);
    });

    it('follows the finger down from the title bar and closes past a third of its height', async () => {
      await openCompact();

      pointer(el('h2'), 'pointerdown', 100);
      await settle();
      expect(el('[role="dialog"]').classList.contains('dragging')).toBe(true);
      pointer(document, 'pointermove', 160);
      await settle();
      expect(offset()).toBe('translateY(60px)');
      vi.advanceTimersByTime(2000);
      pointer(document, 'pointermove', 100 + DIALOG_HEIGHT / 3);
      pointer(document, 'pointerup', 100 + DIALOG_HEIGHT / 3);
      await settle();

      expect(fixture.componentInstance.requests).toBe(1);
      expect(el('[role="dialog"]').classList.contains('dragging')).toBe(false);
    });

    it('slides back after a short, slow swipe and emits nothing', async () => {
      await openCompact();

      pointer(el('h2'), 'pointerdown', 100);
      vi.advanceTimersByTime(2000);
      pointer(document, 'pointermove', 150);
      await settle();
      expect(offset()).toBe('translateY(50px)');
      pointer(document, 'pointerup', 150);
      await settle();

      expect(offset()).toBe('');
      expect(fixture.componentInstance.requests).toBe(0);
    });

    it('closes on a fast flick even when it is short', async () => {
      await openCompact();

      swipe(el('h2'), 40, 50);

      expect(fixture.componentInstance.requests).toBe(1);
    });

    it('does not count a few pixels of finger jitter as a flick', async () => {
      await openCompact();

      swipe(el('h2'), 5, 1);

      expect(fixture.componentInstance.requests).toBe(0);
    });

    it('lets go of the document when the sheet is destroyed mid-swipe', async () => {
      await openCompact();

      const remove = vi.spyOn(document, 'removeEventListener');
      pointer(el('h2'), 'pointerdown', 100);
      fixture.componentInstance.open.set(false);
      await settle();

      const removed = remove.mock.calls.map(([type]) => type);
      expect(removed).toEqual(
        expect.arrayContaining(['pointermove', 'pointerup', 'pointercancel']),
      );
    });

    it('starts a new swipe when the end of the last one never came', async () => {
      await openCompact();
      const touch = (target: EventTarget, type: string, pointerId: number, clientY: number) =>
        target.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            cancelable: true,
            pointerId,
            pointerType: 'touch',
            clientY,
          }),
        );

      // The first finger goes down and its end is lost; a second one swipes.
      touch(el('h2'), 'pointerdown', 7, 100);
      touch(el('h2'), 'pointerdown', 8, 100);
      vi.advanceTimersByTime(2000);
      touch(document, 'pointermove', 8, 100 + DIALOG_HEIGHT);
      touch(document, 'pointerup', 8, 100 + DIALOG_HEIGHT);
      await settle();

      expect(fixture.componentInstance.requests).toBe(1);
      expect(el('[role="dialog"]').classList.contains('dragging')).toBe(false);
    });

    it('slides back after a close swipe when the parent keeps the sheet open', async () => {
      await openCompact();

      swipe(el('h2'), 200, 2000);
      await settle();

      expect(fixture.componentInstance.requests).toBe(1);
      expect(offset()).toBe('');
    });

    it('does not close on a tap on the title bar', async () => {
      await openCompact();

      pointer(el('h2'), 'pointerdown', 100);
      pointer(document, 'pointerup', 100);

      expect(fixture.componentInstance.requests).toBe(0);
    });

    it('stays put on a swipe up', async () => {
      await openCompact();

      pointer(el('h2'), 'pointerdown', 100);
      pointer(document, 'pointermove', 20);
      await settle();
      expect(offset()).toBe('');
      vi.advanceTimersByTime(10);
      pointer(document, 'pointerup', 20);

      expect(fixture.componentInstance.requests).toBe(0);
    });

    it('ignores a mouse', async () => {
      await openCompact();

      swipe(el('h2'), 250, 2000, 'mouse');
      await settle();

      expect(offset()).toBe('');
      expect(fixture.componentInstance.requests).toBe(0);
    });

    it('ignores a touch that starts on ✕ or in the body', async () => {
      await openCompact();

      swipe(el('.close'), 250, 2000);
      swipe(el('#first'), 250, 2000);
      await settle();

      expect(offset()).toBe('');
      expect(fixture.componentInstance.requests).toBe(0);
    });

    it('stops when the browser cancels the touch', async () => {
      await openCompact();

      pointer(el('h2'), 'pointerdown', 100);
      pointer(document, 'pointermove', 180);
      pointer(document, 'pointercancel', 180);
      await settle();

      expect(offset()).toBe('');
      pointer(document, 'pointermove', 250);
      pointer(document, 'pointerup', 250);
      expect(fixture.componentInstance.requests).toBe(0);
    });

    it('has no swipe from 1024 px', async () => {
      Object.defineProperty(window, 'matchMedia', {
        configurable: true,
        value: (query: string) => ({ matches: query === '(min-width: 1024px)' }),
      });
      await openCompact();

      swipe(el('h2'), 250, 2000);
      await settle();

      expect(offset()).toBe('');
      expect(fixture.componentInstance.requests).toBe(0);
    });
  });

  describe('the clearance for the toast (4.2-T2)', () => {
    /** The top of each sheet's footer and the bottom of its dialog, by the sheet's id; the screen is 800 px high. */
    const footerTops: Record<string, number> = { first: 700, second: 640 };
    let footerHeight = 60;
    let innerHeight: PropertyDescriptor | undefined;

    const clearance = () => document.documentElement.style.getPropertyValue('--sheet-clearance');

    beforeEach(() => {
      footerHeight = 60;
      innerHeight = Object.getOwnPropertyDescriptor(window, 'innerHeight');
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 });
      vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (
        this: HTMLElement,
      ) {
        return this.classList.contains('footer') ? footerHeight : 0;
      });
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: Element,
      ) {
        const id = this.closest('app-sheet')?.id || 'first';
        const top = this.classList.contains('footer') ? footerTops[id] : 790;
        return { top, bottom: 790 } as DOMRect;
      });
    });

    afterEach(() => {
      vi.restoreAllMocks();
      if (innerHeight) {
        Object.defineProperty(window, 'innerHeight', innerHeight);
      }
      document.documentElement.style.removeProperty('--sheet-clearance');
    });

    it('publishes how far the top of its footer is from the bottom of the screen while it is open, and removes it on close', async () => {
      expect(clearance()).toBe('');

      await openSheet();
      expect(clearance()).toBe('100px');

      fixture.componentInstance.open.set(false);
      await settle();
      expect(clearance()).toBe('');
    });

    it('publishes the bottom of the dialog when the footer is empty', async () => {
      footerHeight = 0;
      await openSheet();

      expect(clearance()).toBe('10px');
    });

    it('lets the topmost of two sheets publish, and the one below publish again when it closes', async () => {
      @Component({
        imports: [Sheet],
        template: `
          <!-- The second inside the first, as a sheet opened from a sheet is: two sheets side by side would pull the
            focus from each other. -->
          @if (first()) {
            <app-sheet id="first" heading="First">
              @if (second()) {
                <app-sheet id="second" heading="Second">
                  <button appSheetFooter type="button">B</button>
                </app-sheet>
              }
              <button appSheetFooter type="button">A</button>
            </app-sheet>
          }
        `,
        changeDetection: ChangeDetectionStrategy.OnPush,
      })
      class TwoSheets {
        readonly first = signal(true);
        readonly second = signal(false);
      }

      const two = TestBed.createComponent(TwoSheets);
      document.body.appendChild(two.nativeElement);
      const render = async () => {
        two.detectChanges();
        await two.whenStable();
        two.detectChanges();
      };
      await render();
      expect(clearance()).toBe('100px');

      two.componentInstance.second.set(true);
      await render();
      expect(clearance()).toBe('160px');

      two.componentInstance.second.set(false);
      await render();
      expect(clearance()).toBe('100px');

      two.componentInstance.first.set(false);
      await render();
      expect(clearance()).toBe('');

      two.destroy();
      (two.nativeElement as HTMLElement).remove();
      // The shared afterEach destroys a fixture: give it an empty one.
      fixture = TestBed.createComponent(Host);
    });
  });

  it('tells the parent what asked it to close: Esc, ✕ or the scrim', async () => {
    await openSheet();

    key(el('#first'), 'Escape');
    el('.close').click();
    el('.scrim').click();

    expect(fixture.componentInstance.reasons).toEqual(['escape', 'close', 'scrim']);
  });
});
