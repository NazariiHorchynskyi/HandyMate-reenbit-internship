import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { StickyActionBar } from './sticky-action-bar';

@Component({
  imports: [StickyActionBar],
  template: `
    <app-sticky-action-bar>
      <button type="button">Continue</button>
    </app-sticky-action-bar>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {}

@Component({
  imports: [StickyActionBar],
  template: `
    @for (bar of bars(); track bar) {
      <app-sticky-action-bar [attr.data-bar]="bar" />
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Bars {
  readonly bars = signal<string[]>([]);
}

const VARIABLE = '--action-bar-height';

/** A stand-in for the browser's ResizeObserver: tests fire its callback by hand. */
class FakeResizeObserver {
  static instances: FakeResizeObserver[] = [];
  readonly observed: Element[] = [];
  readonly options: (ResizeObserverOptions | undefined)[] = [];
  disconnected = false;

  constructor(private readonly callback: ResizeObserverCallback) {
    FakeResizeObserver.instances.push(this);
  }

  observe(target: Element, options?: ResizeObserverOptions): void {
    this.options.push(options);
    this.observed.push(target);
  }

  disconnect(): void {
    this.disconnected = true;
  }

  fire(): void {
    this.callback([], this as unknown as ResizeObserver);
  }
}

function published(): string {
  return document.documentElement.style.getPropertyValue(VARIABLE);
}

describe('StickyActionBar', () => {
  it('shows the projected button', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();

    const button = (fixture.nativeElement as HTMLElement).querySelector(
      'app-sticky-action-bar button',
    );
    expect(button?.textContent).toBe('Continue');
  });

  describe('--action-bar-height', () => {
    let heights: Map<Element, number>;

    beforeEach(() => {
      FakeResizeObserver.instances = [];
      heights = new Map();
      vi.stubGlobal('ResizeObserver', FakeResizeObserver);
      // jsdom has no layout: every element reports 0 unless the test gives it a height.
      vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (
        this: HTMLElement,
      ) {
        return heights.get(this) ?? 0;
      });
    });

    afterEach(() => {
      document.documentElement.style.removeProperty(VARIABLE);
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    });

    /** Mounts the bars with the given names, in order. */
    function mount(...names: string[]): ComponentFixture<Bars> {
      const fixture = TestBed.createComponent(Bars);
      fixture.detectChanges();
      show(fixture, ...names);
      return fixture;
    }

    function show(fixture: ComponentFixture<Bars>, ...names: string[]): void {
      fixture.componentInstance.bars.set(names);
      fixture.detectChanges();
    }

    function bar(fixture: ComponentFixture<Bars>, name: string): HTMLElement {
      return (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(
        `[data-bar="${name}"]`,
      )!;
    }

    /** jsdom does not apply the component's media queries, so the position is set inline. */
    function measure(element: HTMLElement, position: string, height: number): void {
      element.style.position = position;
      heights.set(element, height);
    }

    it('is unset when there is no bar', () => {
      expect(published()).toBe('');
    });

    it('observes its own host', () => {
      const fixture = mount('a');

      expect(FakeResizeObserver.instances.length).toBe(1);
      expect(FakeResizeObserver.instances[0].observed).toEqual([bar(fixture, 'a')]);
      expect(FakeResizeObserver.instances[0].options).toEqual([{ box: 'border-box' }]);
    });

    it('publishes the height of a sticky bar and follows its resizes', () => {
      const fixture = mount('a');
      expect(published()).toBe('0px');

      measure(bar(fixture, 'a'), 'sticky', 81);
      FakeResizeObserver.instances[0].fire();
      expect(published()).toBe('81px');

      heights.set(bar(fixture, 'a'), 96);
      FakeResizeObserver.instances[0].fire();
      expect(published()).toBe('96px');
    });

    it('publishes 0px when the bar is not sticky, whatever its height', () => {
      const fixture = mount('a');
      measure(bar(fixture, 'a'), 'sticky', 81);
      FakeResizeObserver.instances[0].fire();
      expect(published()).toBe('81px');

      measure(bar(fixture, 'a'), 'static', 40);
      FakeResizeObserver.instances[0].fire();

      expect(published()).toBe('0px');
    });

    it('publishes 0px and does not fail when there is no ResizeObserver', () => {
      vi.stubGlobal('ResizeObserver', undefined);
      // Everything says "sticky, 81 px": without an observer the bar still publishes 0px.
      vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(81);
      vi.spyOn(window, 'getComputedStyle').mockReturnValue({
        position: 'sticky',
      } as CSSStyleDeclaration);

      mount('a');

      expect(published()).toBe('0px');
    });

    it('removes the variable when the last bar is destroyed', () => {
      const fixture = mount('a');
      expect(published()).toBe('0px');

      show(fixture);

      expect(published()).toBe('');
      expect(FakeResizeObserver.instances[0].disconnected).toBe(true);
    });

    it('keeps the value of the new page when the old bar is destroyed after the new one wrote', () => {
      const fixture = mount('old');
      measure(bar(fixture, 'old'), 'sticky', 70);
      FakeResizeObserver.instances[0].fire();
      expect(published()).toBe('70px');

      // The new page's bar arrives first and writes; the old one leaves afterwards.
      show(fixture, 'old', 'new');
      measure(bar(fixture, 'new'), 'sticky', 90);
      FakeResizeObserver.instances[1].fire();
      expect(published()).toBe('90px');

      show(fixture, 'new');

      expect(published()).toBe('90px');
    });
  });
});
