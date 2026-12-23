import {
  ChangeDetectionStrategy,
  Component,
  Resource,
  ResourceStatus,
  signal,
} from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Icon, IconName } from '../icon/icon';
import { Skeleton } from '../skeleton/skeleton';
import {
  DEFAULT_ERROR_TEXT,
  SKELETON_DELAY_MS,
  ScreenContent,
  ScreenLoadState,
  ScreenSkeleton,
  ScreenState,
  screenStateOf,
} from './screen-state';

/** Counts how often the content template is created. */
let contentCreated = 0;

@Component({
  selector: 'app-content-probe',
  template: '<p class="content">Data</p><button class="inside" type="button">Open</button>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class ContentProbe {
  constructor() {
    contentCreated++;
  }
}

@Component({
  selector: 'app-host',
  imports: [ContentProbe, ScreenContent, ScreenSkeleton, ScreenState, Skeleton],
  template: `
    <app-screen-state
      [state]="state()"
      [emptyIcon]="emptyIcon"
      [emptyText]="emptyText"
      [errorLook]="errorLook"
      (retry)="retries = retries + 1"
    >
      <ng-template appScreenSkeleton><app-skeleton class="line" /></ng-template>
      <ng-template appScreenContent><app-content-probe /></ng-template>
      @if (withAction) {
        <button appEmptyAction type="button" class="add">Add customer</button>
      }
    </app-screen-state>
    <button class="outside" type="button">Outside</button>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly state = signal<ScreenLoadState>('loading');
  emptyIcon: IconName | undefined = 'customers';
  emptyText = 'No customers yet.';
  withAction = true;
  errorLook: 'banner' | 'centered' = 'banner';
  retries = 0;
}

/** A screen with its own texts, as the Jobs mockups (layouts/state_empty_360.png, state_error_360.png). */
@Component({
  selector: 'app-host-with-texts',
  imports: [ScreenState],
  template: `
    <app-screen-state
      [state]="state()"
      emptyIcon="jobs"
      emptyTitle="No open jobs yet"
      emptyText="Start with an estimate. Its job shows up here as soon as you create it."
      errorText="Couldn't load your jobs. Check your connection."
      errorHint="Your jobs will show here once they load."
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class HostWithTexts {
  readonly state = signal<ScreenLoadState>('empty');
}

describe('ScreenState', () => {
  let fixture: ComponentFixture<Host>;

  beforeEach(() => {
    vi.useFakeTimers();
    contentCreated = 0;
    fixture = TestBed.createComponent(Host);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function host(): HTMLElement {
    return (fixture.nativeElement as HTMLElement).querySelector('app-screen-state')!;
  }

  function set(state: ScreenLoadState): void {
    fixture.componentInstance.state.set(state);
    fixture.detectChanges();
  }

  function wait(ms: number): void {
    vi.advanceTimersByTime(ms);
    fixture.detectChanges();
  }

  function skeleton(): Element | null {
    return host().querySelector('.skeleton');
  }

  describe('loading', () => {
    it('shows nothing for the first 300 ms, but is busy at once', () => {
      fixture.detectChanges();

      expect(host().getAttribute('aria-busy')).toBe('true');
      expect(host().children.length).toBe(0);

      wait(SKELETON_DELAY_MS - 1);
      expect(skeleton()).toBeNull();
      expect(SKELETON_DELAY_MS).toBe(300);
    });

    it('shows the skeleton, hidden from screen readers, after 300 ms of loading', () => {
      fixture.detectChanges();
      wait(SKELETON_DELAY_MS);

      expect(skeleton()?.getAttribute('aria-hidden')).toBe('true');
      expect(skeleton()?.querySelector('app-skeleton.line')).not.toBeNull();
      expect(host().getAttribute('aria-busy')).toBe('true');
      expect(contentCreated).toBe(0);
    });

    it('never shows the skeleton when the load ends within 300 ms', () => {
      fixture.detectChanges();
      wait(SKELETON_DELAY_MS - 1);

      set('content');
      expect(skeleton()).toBeNull();
      wait(SKELETON_DELAY_MS);

      expect(skeleton()).toBeNull();
      expect(host().getAttribute('aria-busy')).toBeNull();
      expect(host().querySelector('.content')?.textContent).toBe('Data');
    });
  });

  describe('error', () => {
    beforeEach(() => {
      fixture.componentInstance.state.set('error');
      fixture.detectChanges();
    });

    it(`announces the default "Couldn't load. Check your connection." in the danger banner, with Try again`, () => {
      const alert = host().querySelector('[role="alert"]');
      expect(alert?.localName).toBe('app-banner');
      expect(alert?.classList).toContain('banner-danger');
      expect(alert?.querySelector('.text')?.textContent?.trim()).toBe(DEFAULT_ERROR_TEXT);
      expect(DEFAULT_ERROR_TEXT).toBe("Couldn't load. Check your connection.");
      const block = host().querySelector('.error')!;
      expect(block.contains(alert)).toBe(true);
      expect(block.querySelector('app-icon')).not.toBeNull();
      expect(host().querySelector('.error-hint')).toBeNull();
      const retry = block.querySelector<HTMLButtonElement>('button.action');
      expect(retry?.textContent?.trim()).toBe('Try again');
      expect(retry?.getAttribute('type')).toBe('button');
      expect(host().getAttribute('aria-busy')).toBeNull();
      expect(contentCreated).toBe(0);
    });

    it('emits retry on Try again', () => {
      host().querySelector<HTMLButtonElement>('app-banner.error button.action')!.click();

      expect(fixture.componentInstance.retries).toBe(1);
    });

    it('keeps the focus on the host after Try again, when the button goes with the error', () => {
      host().querySelector<HTMLButtonElement>('app-banner.error button.action')!.focus();

      host().querySelector<HTMLButtonElement>('app-banner.error button.action')!.click();
      expect(document.activeElement).toBe(host());
      expect(host().getAttribute('tabindex')).toBe('-1');

      set('loading');
      expect(host().querySelector('app-banner.error button.action')).toBeNull();
      expect(document.activeElement).toBe(host());
    });

    it('back to loading, waits 300 ms again before the skeleton', () => {
      set('loading');
      expect(host().querySelector('[role="alert"]')).toBeNull();
      expect(skeleton()).toBeNull();

      wait(SKELETON_DELAY_MS - 1);
      expect(skeleton()).toBeNull();

      wait(1);
      expect(skeleton()).not.toBeNull();
    });
  });

  describe('error, centered look', () => {
    beforeEach(() => {
      fixture.componentInstance.errorLook = 'centered';
      fixture.componentInstance.state.set('error');
      fixture.detectChanges();
    });

    it('shows the centred message with its own words instead of the banner', () => {
      expect(host().querySelector('app-banner')).toBeNull();
      expect(host().querySelector('[role="alert"] .title')?.textContent?.trim()).toBe(
        "Couldn't load.",
      );
      expect(host().querySelector('[role="alert"] .text')?.textContent?.trim()).toBe(
        'Check your signal and try again.',
      );
      expect(host().querySelector('button.retry')?.textContent?.trim()).toBe('Try again');
      expect(host().getAttribute('aria-busy')).toBeNull();
    });

    it('emits retry and keeps the focus on the host', () => {
      const retry = host().querySelector<HTMLButtonElement>('button.retry')!;
      retry.focus();
      retry.click();

      expect(fixture.componentInstance.retries).toBe(1);
      expect(document.activeElement).toBe(host());
    });
  });

  // Design Note 3.7-T3: a reload of content on screen failed, and its focused control went with the content.
  describe('error after content', () => {
    function button(selector: string): HTMLButtonElement {
      return (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(selector)!;
    }

    for (const look of ['banner', 'centered'] as const) {
      it(`moves the focus to the host when the error replaces the control that had it (${look})`, () => {
        fixture.componentInstance.errorLook = look;
        set('content');
        button('button.inside').focus();

        set('error');

        expect(document.activeElement).toBe(host());
      });
    }

    it('leaves the focus where it is when it is outside the screen', () => {
      fixture.componentInstance.errorLook = 'centered';
      set('content');
      button('button.outside').focus();

      set('error');

      expect(document.activeElement).toBe(button('button.outside'));
    });
  });

  describe('empty', () => {
    it('shows the sentence and the projected action', () => {
      set('empty');

      expect(host().querySelector('.empty-text')?.textContent?.trim()).toBe('No customers yet.');
      expect(host().querySelector('button.add')?.textContent?.trim()).toBe('Add customer');
      expect(contentCreated).toBe(0);
    });

    it('shows only the sentence without an action', () => {
      fixture.componentInstance.withAction = false;
      set('empty');

      expect(host().querySelector('.empty-text')?.textContent?.trim()).toBe('No customers yet.');
      expect(host().querySelector('button')).toBeNull();
    });

    it('shows the action in no other state', () => {
      set('content');

      expect(host().querySelector('button.add')).toBeNull();
    });

    it('has no title unless the screen sets one', () => {
      set('empty');

      expect(host().querySelector('h2')).toBeNull();
    });

    // Nazarii's review of BUG-061: every empty state has its icon, and a list that forgets it fails its spec.
    it('throws in dev mode when the screen sets no icon', () => {
      fixture.componentInstance.emptyIcon = undefined;
      fixture.componentInstance.state.set('empty');

      expect(() => fixture.detectChanges()).toThrow(/needs an icon\. Set emptyIcon/);
    });

    it('needs no icon in the other states', () => {
      fixture.componentInstance.emptyIcon = undefined;

      for (const state of ['loading', 'error', 'content'] as const) {
        expect(() => set(state), state).not.toThrow();
      }
    });

    it('has no sentence when the screen gives an empty one', () => {
      fixture.componentInstance.emptyText = '';
      set('empty');

      expect(host().querySelector('.empty-text')).toBeNull();
    });
  });

  describe("with the screen's own texts", () => {
    let withTexts: ComponentFixture<HostWithTexts>;

    function root(): HTMLElement {
      return withTexts.nativeElement as HTMLElement;
    }

    beforeEach(() => {
      withTexts = TestBed.createComponent(HostWithTexts);
      withTexts.detectChanges();
    });

    it('empty: the icon in its circle, the title as a heading, then the sentence', () => {
      const empty = root().querySelector('.empty')!;

      expect(
        withTexts.debugElement
          .query((el) => el.nativeElement === empty.querySelector('.empty-icon app-icon'))
          .injector.get(Icon)
          .name(),
      ).toBe('jobs');
      expect(empty.querySelector('h2.empty-title')?.textContent?.trim()).toBe('No open jobs yet');
      expect(empty.querySelector('.empty-text')?.textContent?.trim()).toBe(
        'Start with an estimate. Its job shows up here as soon as you create it.',
      );
      expect([...empty.children].map((child) => child.className)).toEqual([
        'empty-icon',
        'empty-title',
        'empty-text',
      ]);
    });

    it('error: the message in the banner, then the hint under it', () => {
      withTexts.componentInstance.state.set('error');
      withTexts.detectChanges();

      expect(root().querySelector('[role="alert"] .text')?.textContent?.trim()).toBe(
        "Couldn't load your jobs. Check your connection.",
      );
      const hint = root().querySelector('.error-hint');
      expect(hint?.textContent?.trim()).toBe('Your jobs will show here once they load.');
      expect(hint?.previousElementSibling?.localName).toBe('app-banner');
    });
  });

  describe('content', () => {
    it('creates the content only when it is shown, and only the content', () => {
      fixture.detectChanges();
      expect(contentCreated).toBe(0);

      set('content');

      expect(contentCreated).toBe(1);
      expect(host().querySelector('.content')?.textContent).toBe('Data');
      expect(host().querySelector('[role="alert"], .empty, .error, .skeleton')).toBeNull();
    });
  });
});

describe('screenStateOf', () => {
  function resource<T>(status: ResourceStatus, value?: T): Resource<T> {
    return {
      status: signal(status),
      value: signal(value as T),
      error: signal(status === 'error' ? new Error('offline') : undefined),
      isLoading: signal(status === 'loading' || status === 'reloading'),
      snapshot: signal({ status, value } as never),
      hasValue: () => value !== undefined,
    } as unknown as Resource<T>;
  }

  const isEmpty = (items: readonly string[]) => items.length === 0;

  it.each<[ResourceStatus, readonly string[] | undefined, ScreenLoadState]>([
    ['idle', undefined, 'loading'],
    ['loading', undefined, 'loading'],
    ['error', undefined, 'error'],
    ['reloading', undefined, 'loading'],
    ['reloading', ['a'], 'content'],
    ['resolved', ['a'], 'content'],
    ['resolved', [], 'empty'],
    ['local', [], 'empty'],
  ])('maps %s with %j to %s', (status, value, expected) => {
    expect(screenStateOf(resource(status, value), isEmpty)).toBe(expected);
  });

  it('is never empty without an isEmpty check', () => {
    expect(screenStateOf(resource('resolved', []))).toBe('content');
  });
});
