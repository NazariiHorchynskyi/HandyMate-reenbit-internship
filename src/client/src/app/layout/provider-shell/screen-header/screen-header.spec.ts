import { Location } from '@angular/common';
import { SpyLocation, provideLocationMocks } from '@angular/common/testing';
import { ChangeDetectionStrategy, Component, WritableSignal, inject, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By, Title } from '@angular/platform-browser';
import { Router, RouterOutlet, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { NotificationDotService } from '../../../shared/notifications/notification-dot.service';
import { NOTIFICATIONS_FROM_KEY } from '../../../shared/notifications/notifications-origin';
import { Icon } from '../../../shared/ui/icon/icon';
import { AppHistoryService } from '../app-history.service';
import { ScreenHeader } from './screen-header';
import { ScreenHeaderService } from './screen-header.service';

/** Stands in for `ProviderShell`: provides what the header uses, and creates the history in its first navigation. */
@Component({
  selector: 'app-host',
  imports: [RouterOutlet, ScreenHeader],
  providers: [AppHistoryService],
  template: '<app-screen-header /><router-outlet />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly history = inject(AppHistoryService);
}

@Component({
  selector: 'app-screen',
  template: '<p>Screen</p>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Screen {}

const TAB = { label: 'Tab', icon: 'more', order: 4 };

/** The four tabs of the app, each with a screen of its own, for the bell's trip to Notifications. */
const APP_TABS = ['home', 'jobs', 'customers', 'more'].map((path) => ({
  path,
  data: { tab: { label: path[0].toUpperCase() + path.slice(1), icon: 'more', order: 1 } },
  children: [{ path: '', title: path[0].toUpperCase() + path.slice(1), component: Screen }],
}));

/** Lets the router handle a popstate: it reacts to it in a `setTimeout`. */
async function settle(): Promise<void> {
  for (let i = 0; i < 3; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

describe('ScreenHeader', () => {
  let harness: RouterTestingHarness;
  let location: SpyLocation;
  /** What `NotificationDotService` says; the shell provides the real service, which has its own tests. */
  let hasNew: WritableSignal<boolean>;

  beforeEach(async () => {
    hasNew = signal(false);
    TestBed.configureTestingModule({
      providers: [
        provideLocationMocks(),
        { provide: NotificationDotService, useValue: { hasNew } },
        provideRouter([
          {
            path: '',
            component: Host,
            children: [
              {
                path: 'tab',
                data: { tab: TAB },
                children: [
                  { path: '', title: 'Tab', component: Screen },
                  // As `account` under `more`: the title on the parent, the page on its empty-path child.
                  { path: 'inner', title: 'Inner', children: [{ path: '', component: Screen }] },
                  {
                    path: 'inner/:id',
                    title: 'Item',
                    children: [
                      { path: '', component: Screen },
                      { path: 'deep', title: 'Deep', component: Screen },
                    ],
                  },
                ],
              },
              { path: 'plain', title: 'Plain', component: Screen },
              ...APP_TABS,
              { path: 'notifications', title: 'Notifications', component: Screen },
              // A tab whose `data.tab` has no label: a slip in the routes.
              {
                path: 'bare',
                data: { tab: { icon: 'more', order: 9 } },
                children: [{ path: 'inner', title: 'Bare inner', component: Screen }],
              },
            ],
          },
        ]),
      ],
    });
    location = TestBed.inject(Location) as SpyLocation;
    // The app does this in its initial navigation, which the harness skips: the router follows browser Back.
    TestBed.inject(Router).setUpLocationChangeListener();
    harness = await RouterTestingHarness.create();
  });

  function header(): HTMLElement {
    return harness.routeNativeElement!.querySelector<HTMLElement>('app-screen-header')!;
  }

  async function open(url: string): Promise<HTMLElement> {
    await harness.navigateByUrl(url);
    harness.detectChanges();
    return header();
  }

  /** The header's back: since BUG-019 always the worded one ("‹ Tab" below a tab, or the screen's own). */
  function back(element: HTMLElement): HTMLButtonElement | null {
    return element.querySelector<HTMLButtonElement>('button.worded-back');
  }

  function bell(element: HTMLElement): HTMLButtonElement | null {
    return element.querySelector<HTMLButtonElement>('button.bell');
  }

  function url(): string {
    return TestBed.inject(Router).url;
  }

  it('on a tab screen, shows the route title as the only heading, with no Back', async () => {
    const element = await open('/tab');

    const headings = harness.routeNativeElement!.querySelectorAll('h1');
    expect(headings.length).toBe(1);
    expect(headings[0].textContent?.trim()).toBe('Tab');
    expect(back(element)).toBeNull();
  });

  // Changed in BUG-019: below a tab the back is the worded one with the tab's label, as every other back.
  it('below a tab, shows the title of the deepest route centred and the worded back "‹ Tab" named "Back to Tab"', async () => {
    const element = await open('/tab/inner');

    expect(element.querySelector('h1')?.textContent?.trim()).toBe('Inner');
    expect(TestBed.inject(Title).getTitle()).toBe('Inner');
    const button = back(element)!;
    expect(button.getAttribute('type')).toBe('button');
    expect(button.getAttribute('aria-label')).toBe('Back to Tab');
    expect(button.textContent?.trim()).toBe('Tab');
    expect(button.querySelector('app-icon')).not.toBeNull();
    expect(element.querySelector('.bar')?.classList).toContain('centred');
    expect(element.querySelector('button.back')).toBeNull();
  });

  it('below a tab with no label, still gives a back: only "‹", named "Back"', async () => {
    const element = await open('/bare/inner');

    const button = back(element)!;
    expect(button).not.toBeNull();
    expect(button.getAttribute('aria-label')).toBe('Back');
    expect(button.textContent?.trim()).toBe('');
    expect(button.querySelector('app-icon')).not.toBeNull();
  });

  it('puts the back, the title, then the bell in the bar, on a tab screen with a back of its own', async () => {
    const element = await open('/plain');
    TestBed.inject(ScreenHeaderService).setBack({ label: 'Home', url: '/home' });
    harness.detectChanges();

    const bar = element.querySelector('.bar')!;
    expect([...bar.children].map((child) => child.className.split(' ')[0])).toEqual([
      'worded-back',
      'title',
      'icon-button',
    ]);
    expect(bar.firstElementChild).toBe(back(element));
    expect(bar.lastElementChild).toBe(bell(element));
  });

  it('shows the title and action a screen gives it instead of the route title and the bell', async () => {
    const element = await open('/tab');
    const run = vi.fn();

    TestBed.inject(ScreenHeaderService).set('Ana Ruiz', { label: 'Edit', run });
    harness.detectChanges();

    expect(element.querySelector('h1')?.textContent?.trim()).toBe('Ana Ruiz');
    expect(bell(element)).toBeNull();
    const action = element.querySelector<HTMLButtonElement>('button.action')!;
    expect(action.textContent?.trim()).toBe('Edit');
    action.click();
    expect(run).toHaveBeenCalledOnce();

    TestBed.inject(ScreenHeaderService).clear();
    harness.detectChanges();

    expect(element.querySelector('h1')?.textContent?.trim()).toBe('Tab');
    expect(bell(element)).not.toBeNull();
  });

  // Added in the QA fixes of the 4.6-T2 build (L2): at 200% text the title broke as "Estimate E-" / "0003".
  it('draws each word of the title in a box of its own, so "E-0003" is never split at its hyphen', async () => {
    const element = await open('/tab/inner');

    TestBed.inject(ScreenHeaderService).set('Estimate E-0003', null);
    harness.detectChanges();

    const title = element.querySelector('h1')!;
    expect(title.textContent?.trim()).toBe('Estimate E-0003');
    expect([...title.querySelectorAll('.word')].map((word) => word.textContent)).toEqual([
      'Estimate',
      'E-0003',
    ]);
  });

  // Added in 4.13-T2 (Design Note 4.13-T2, section 4.3 item 7).
  it('keeps the active tab a screen asks for until clear', () => {
    const service = TestBed.inject(ScreenHeaderService);
    expect(service.activeTab()).toBeNull();

    service.setActiveTab('more');
    expect(service.activeTab()).toBe('more');

    service.clear();
    expect(service.activeTab()).toBeNull();
  });

  it('shows the worded back a screen gives in place of the tab\'s ("Back to Home"), and the tab\'s again after clear', async () => {
    const element = await open('/tab/inner');
    const service = TestBed.inject(ScreenHeaderService);

    service.setBack({ label: 'Home', url: '/home' });
    harness.detectChanges();

    const worded = [...element.querySelectorAll<HTMLElement>('a, button')].find(
      (control) => control.textContent?.trim() === 'Home',
    );
    expect(worded?.getAttribute('aria-label')).toBe('Back to Home');
    expect(element.querySelectorAll('button.worded-back')).toHaveLength(1);
    expect(back(element)).toBe(worded);
    expect(element.querySelector('.bar')?.classList).toContain('centred');
    expect(element.querySelector('h1')?.textContent?.trim()).toBe('Inner');

    service.clear();
    harness.detectChanges();

    expect(service.back()).toBeNull();
    expect(
      [...element.querySelectorAll('a, button')].some((c) => c.textContent?.trim() === 'Home'),
    ).toBe(false);
    expect(element.querySelector('.bar')?.classList).toContain('centred');
    expect(back(element)?.getAttribute('aria-label')).toBe('Back to Tab');
    expect(bell(element), 'no bell below a tab').toBeNull();
  });

  it('with `alwaysUrl`, the worded back opens its URL and does not go back in the history', async () => {
    await open('/tab');
    const element = await open('/tab/inner');
    TestBed.inject(ScreenHeaderService).setBack({ label: 'Jobs', url: '/plain', alwaysUrl: true });
    harness.detectChanges();
    const historyBack = vi.spyOn(location, 'back');

    [...element.querySelectorAll<HTMLElement>('button')]
      .find((control) => control.textContent?.trim() === 'Jobs')!
      .click();
    await settle();
    harness.detectChanges();

    expect(historyBack).not.toHaveBeenCalled();
    expect(url()).toBe('/plain');
  });

  it('shows no Back outside a tab', async () => {
    const element = await open('/plain');

    expect(element.querySelector('h1')?.textContent?.trim()).toBe('Plain');
    expect(back(element)).toBeNull();
  });

  it('gives the title the same `title` class on every screen, with no larger size', async () => {
    for (const path of ['/tab', '/tab/inner', '/plain']) {
      const title = (await open(path)).querySelector('h1')!;
      expect([...title.classList]).toEqual(['title']);
    }
  });

  describe('Back', () => {
    it('with a screen before it, goes back in the browser history to that screen', async () => {
      await open('/tab');
      const element = await open('/tab/inner/7/deep');
      const historyBack = vi.spyOn(location, 'back');

      back(element)!.click();
      await settle();
      harness.detectChanges();

      expect(historyBack).toHaveBeenCalledOnce();
      expect(url()).toBe('/tab');
      expect(header().querySelector('h1')?.textContent?.trim()).toBe('Tab');
      expect(back(header())).toBeNull();
    });

    it('opened directly, goes to the tab in place of the current entry', async () => {
      const element = await open('/tab/inner/7/deep');
      const historyBack = vi.spyOn(location, 'back');

      back(element)!.click();
      await settle();
      harness.detectChanges();

      expect(historyBack).not.toHaveBeenCalled();
      expect(url()).toBe('/tab');
      expect(location.urlChanges.at(-1)).toBe('replace: /tab');
      expect(back(header())).toBeNull();
    });
  });

  // Design Note 6.7-T2: the bell only on a tab screen, with a red dot (no number) and its own name when something is
  // new, and a tap opens Notifications from the tab it was tapped on.
  describe('the bell', () => {
    it('is a button named Notifications with the bell icon on a tab screen and on a screen with no tab', async () => {
      for (const path of ['/tab', '/plain', '/home']) {
        const button = bell(await open(path))!;
        expect(button, path).not.toBeNull();
        expect(button.getAttribute('type')).toBe('button');
        expect(button.getAttribute('aria-label')).toBe('Notifications');
        const icon = harness.routeDebugElement!.query(By.css('button.bell app-icon'));
        expect((icon.componentInstance as Icon).name()).toBe('bell');
      }
    });

    it('is not on a screen below a tab: Inner, Deep, a tab with no label', async () => {
      for (const path of ['/tab/inner', '/tab/inner/7/deep', '/bare/inner']) {
        const element = await open(path);

        expect(bell(element), path).toBeNull();
        expect(back(element), `${path} has its back`).not.toBeNull();
      }
    });

    it('has no dot, and the name "Notifications", while there is nothing new or no answer yet', async () => {
      const element = await open('/tab');

      expect(hasNew()).toBe(false);
      expect(bell(element)!.getAttribute('aria-label')).toBe('Notifications');
      expect(element.querySelector('button.bell .dot')).toBeNull();
    });

    it('shows a red dot, aria-hidden and with no number, and the name "Notifications, new" when something is new', async () => {
      const element = await open('/tab');

      hasNew.set(true);
      harness.detectChanges();

      const button = bell(element)!;
      expect(button.getAttribute('aria-label')).toBe('Notifications, new');
      const dot = button.querySelector('.dot');
      expect(dot, 'the dot').not.toBeNull();
      expect(dot!.getAttribute('aria-hidden')).toBe('true');
      expect((button.textContent ?? '').trim(), 'no number').toBe('');
      expect(dot!.textContent?.trim()).toBe('');
    });

    it('takes the dot away when nothing is new any more', async () => {
      hasNew.set(true);
      const element = await open('/tab');
      expect(element.querySelector('button.bell .dot')).not.toBeNull();

      hasNew.set(false);
      harness.detectChanges();

      expect(element.querySelector('button.bell .dot')).toBeNull();
      expect(bell(element)!.getAttribute('aria-label')).toBe('Notifications');
    });

    it('shows no dot on **…** or on a bell a screen turned off', async () => {
      hasNew.set(true);
      const element = await open('/tab');
      TestBed.inject(ScreenHeaderService).setBell(false);
      harness.detectChanges();
      expect(element.querySelector('.dot')).toBeNull();

      TestBed.inject(ScreenHeaderService).setMenu({ label: 'More actions', run: vi.fn() });
      harness.detectChanges();
      expect(element.querySelector('.dot')).toBeNull();
    });

    it.each(['home', 'jobs', 'customers', 'more'])(
      'opens Notifications on a tap, as a new history entry, with the tab %s in the router state',
      async (tab) => {
        const element = await open(`/${tab}`);

        bell(element)!.click();
        await settle();
        harness.detectChanges();

        expect(url()).toBe('/notifications');
        expect(location.urlChanges.at(-1)).toBe('/notifications');
        expect(location.getState()).toMatchObject({ [NOTIFICATIONS_FROM_KEY]: tab });
      },
    );

    it('opens Notifications from the first segment of the URL, whatever the query says', async () => {
      const element = await open('/jobs?tab=completed&q=lin');

      bell(element)!.click();
      await settle();

      expect(url()).toBe('/notifications');
      expect(location.getState()).toMatchObject({ [NOTIFICATIONS_FROM_KEY]: 'jobs' });
    });

    it('no longer shows the "Coming soon" toast', async () => {
      const element = await open('/tab');

      bell(element)!.click();
      await settle();
      harness.detectChanges();

      expect(harness.routeNativeElement!.textContent).not.toContain('Coming soon');
    });
  });

  // The Job screen's **…** and hidden bell (Design Note 3.4-T1c). Found by accessible name only.
  describe('a menu and a hidden bell given by a screen', () => {
    /** The button in the header whose accessible name (`aria-label`, else its text) is `name`. */
    function named(element: HTMLElement, name: string): HTMLElement | null {
      return (
        [...element.querySelectorAll<HTMLElement>('a, button')].find((candidate) => {
          const candidateName = (
            candidate.getAttribute('aria-label') ??
            candidate.textContent ??
            ''
          )
            .replace(/\s+/g, ' ')
            .trim();
          return candidateName === name;
        }) ?? null
      );
    }

    it('shows **…** named "More actions" in place of the bell, and a tap runs it', async () => {
      const element = await open('/tab');
      expect(bell(element), 'the bell before').not.toBeNull();
      const run = vi.fn();

      TestBed.inject(ScreenHeaderService).setMenu({ label: 'More actions', run });
      harness.detectChanges();

      expect(bell(element)).toBeNull();
      const menu = named(element, 'More actions')!;
      expect(menu).not.toBeNull();
      expect(menu.classList.contains('icon-button')).toBe(true);
      expect(menu.querySelector('app-icon')).not.toBeNull();
      menu.click();
      expect(run).toHaveBeenCalledOnce();
    });

    it('hides the bell when the screen turns it off, and leaves the right side empty', async () => {
      const element = await open('/tab');
      expect(bell(element), 'the bell before').not.toBeNull();

      TestBed.inject(ScreenHeaderService).setBell(false);
      harness.detectChanges();

      expect(bell(element)).toBeNull();
      expect(named(element, 'Notifications')).toBeNull();
      expect(named(element, 'More actions')).toBeNull();
      expect(element.querySelector('h1')?.textContent?.trim()).toBe('Tab');
    });

    it('goes back to the bell when the screen clears what it gave', async () => {
      const element = await open('/tab');
      const header = TestBed.inject(ScreenHeaderService);
      header.setBell(false);
      header.setMenu({ label: 'More actions', run: vi.fn() });
      harness.detectChanges();
      expect(named(element, 'More actions')).not.toBeNull();
      expect(bell(element)).toBeNull();

      header.clear();
      harness.detectChanges();

      expect(header.bell()).toBe(true);
      expect(bell(element)).not.toBeNull();
      expect(named(element, 'More actions')).toBeNull();
    });

    it('without them is the header as before: the back below a tab (no bell there) and no "More actions"', async () => {
      const element = await open('/tab/inner');

      expect(back(element)).not.toBeNull();
      expect(bell(element)).toBeNull();
      expect(named(element, 'More actions')).toBeNull();
    });

    it('gives a screen a worded back of its own with no bell where the screen has no tab', async () => {
      const element = await open('/plain');
      TestBed.inject(ScreenHeaderService).setBack({ label: 'Home', url: '/home' });
      TestBed.inject(ScreenHeaderService).setBell(false);
      harness.detectChanges();

      expect(back(element)!.textContent?.trim()).toBe('Home');
      expect(bell(element)).toBeNull();
    });
  });

  // BUG-018 (Design Note "‹ Estimates" in full on the new Estimate form): one row while the whole back fits beside the
  // centred title, else the title on a row of its own, centred. jsdom has no layout, so the widths are given here.
  describe('a worded back that does not fit beside the centred title', () => {
    /**
     * The widths the header measures, in px: the bar, the whole back, each word of the title (or, in `words`, the
     * place and width of a given word), the bell. The bar has 16 px padding on each side and 8 px column gaps, so a
     * 328 px bar leaves 280 px, and the row fits while `2 × side + title ≤ 278` (2 px spare).
     */
    let layout: {
      bar: number;
      back: number;
      word: number;
      right: number;
      words?: Record<string, { left: number; width: number }>;
    };
    /** The word of the title that the browser would put on a second line, if any. */
    let secondLine: string | null;
    /** The root's font size: the text size the gap's rem follows. */
    let rootFontSize: string;
    /** `--bar-column-gap` as the bar's computed style gives it. */
    let barColumnGap: string;
    let observers: FakeResizeObserver[];
    /** The frames asked for; run by `resize`, so Angular's own frames are never run out of turn. */
    let frames: (() => void)[];

    class FakeResizeObserver {
      readonly observed: Element[] = [];
      disconnected = false;

      constructor(readonly callback: () => void) {
        observers.push(this);
      }

      observe(target: Element): void {
        this.observed.push(target);
      }

      disconnect(): void {
        this.disconnected = true;
      }
    }

    beforeEach(() => {
      layout = { bar: 328, back: 60, word: 100, right: 48 };
      secondLine = null;
      observers = [];
      frames = [];
      vi.stubGlobal('ResizeObserver', FakeResizeObserver);
      vi.stubGlobal('requestAnimationFrame', (run: () => void) => frames.push(run));
      vi.stubGlobal('cancelAnimationFrame', () => undefined);
      vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (
        this: HTMLElement,
      ) {
        return this.classList.contains('bar') ? layout.bar : 0;
      });
      vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (
        this: HTMLElement,
      ) {
        if (this.classList.contains('worded-back')) {
          return layout.back;
        }
        if (this.classList.contains('word')) {
          return layout.words?.[this.textContent ?? '']?.width ?? layout.word;
        }
        return this.matches('.bell, .menu, .action') ? layout.right : 0;
      });
      vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(function (
        this: HTMLElement,
      ) {
        return this.classList.contains('word')
          ? (layout.words?.[this.textContent ?? '']?.left ?? 0)
          : 0;
      });
      vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (
        this: HTMLElement,
      ) {
        return this.classList.contains('word') && this.textContent === secondLine ? 30 : 0;
      });
      // jsdom resolves no `var(--…)`: the bar's padding and gaps as the styles give them on a phone. As in the
      // browser, the two-row bar (`wrapped`) has no column gap, while `--bar-column-gap` stays 0.5rem. The root's font
      // size is the text size (16 px, 32 px at 200%); the root's other styles are the real ones.
      rootFontSize = '16px';
      barColumnGap = ' 0.5rem';
      const computed = window.getComputedStyle.bind(window);
      vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) => {
        if (element === document.documentElement) {
          const real = computed(element, pseudo);
          // Methods run on the real declaration: jsdom refuses them on a proxy (its own brand check).
          return new Proxy(real, {
            get: (target, name) => {
              if (name === 'fontSize') {
                return rootFontSize;
              }
              const value: unknown = Reflect.get(target, name, target);
              return typeof value === 'function' ? value.bind(target) : value;
            },
          });
        }
        if (element instanceof HTMLElement && element.classList.contains('bar')) {
          return {
            paddingLeft: '16px',
            paddingRight: '16px',
            columnGap: element.classList.contains('wrapped') ? '0px' : '8px',
            getPropertyValue: (name: string) => (name === '--bar-column-gap' ? barColumnGap : ''),
          } as unknown as CSSStyleDeclaration;
        }
        return computed(element, pseudo);
      });
    });

    afterEach(() => {
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    });

    function bar(element: HTMLElement): HTMLElement {
      return element.querySelector<HTMLElement>('.bar')!;
    }

    function liveObservers(): FakeResizeObserver[] {
      return observers.filter((observer) => !observer.disconnected);
    }

    /** The browser reports a new size: the live observers run, then the frame they asked for. */
    function resize(): void {
      const before = frames.length;
      liveObservers().forEach((observer) => observer.callback());
      frames.splice(before).forEach((run) => run());
    }

    /** A screen with a worded back; `/plain` has the bell (a tab screen), `/tab/inner` has none (below a tab). */
    async function withBack(label: string, screen = '/tab/inner'): Promise<HTMLElement> {
      const element = await open(screen);
      TestBed.inject(ScreenHeaderService).setBack({ label, url: '/tab' });
      harness.detectChanges();
      return element;
    }

    it('keeps one row, the title centred, while the whole back fits', async () => {
      const element = await withBack('Home');

      expect(bar(element).classList).toContain('centred');
      expect(bar(element).classList).not.toContain('wrapped');
    });

    it('puts the title on a row of its own when the whole back does not fit beside it', async () => {
      layout.back = 105;
      layout.word = 142;

      const element = await withBack('Estimates');

      expect(bar(element).classList).toContain('wrapped');
      expect(bar(element).classList).not.toContain('stacked');
      expect(element.querySelector('h1')?.textContent?.trim()).toBe('Inner');
    });

    it('counts the part of the word the ellipsis hides, so a cut back still wraps', async () => {
      layout.word = 142;
      // On one row the box is cut to its side: 97 px of word in a 57 px span. The 60 px box alone would fit.
      vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (
        this: HTMLElement,
      ) {
        return this.parentElement?.classList.contains('worded-back') ? 97 : 0;
      });
      vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (
        this: HTMLElement,
      ) {
        if (this.classList.contains('bar')) {
          return layout.bar;
        }
        return this.parentElement?.classList.contains('worded-back') ? 57 : 0;
      });
      layout.back = 60;

      const element = await withBack('Estimates');

      expect(bar(element).classList).toContain('wrapped');
    });

    it('wraps when the title alone takes more than one line', async () => {
      secondLine = 'words';
      const element = await withBack('Home');

      TestBed.inject(ScreenHeaderService).set('Two words', null);
      harness.detectChanges();

      expect(bar(element).classList).toContain('wrapped');
    });

    it('measures again when the width changes, and goes back to one row when the bar is wide again', async () => {
      layout.word = 142;
      const element = await withBack('Estimates');
      expect(bar(element).classList).not.toContain('wrapped');
      expect(liveObservers()).toHaveLength(1);
      expect(liveObservers()[0].observed).toEqual([
        bar(element),
        element.querySelector('h1'),
        element.querySelector('.worded-back'),
      ]);

      layout.back = 105;
      resize();
      expect(bar(element).classList, 'narrow').toContain('wrapped');

      layout.bar = 500;
      resize();
      expect(bar(element).classList, 'wide').not.toContain('wrapped');
    });

    it("gives a `stacked` back its two rows without measuring, measures the tab's back after clear, and drops `wrapped` on a tab screen", async () => {
      layout.back = 105;
      layout.word = 142;
      const element = await withBack('Estimates');
      const service = TestBed.inject(ScreenHeaderService);

      // Widths that would not fit on one row: `stacked` alone gives the two rows.
      service.setBack({ label: 'Estimates', url: '/tab', stacked: true });
      harness.detectChanges();
      expect(bar(element).classList).toContain('stacked');
      expect(bar(element).classList, 'stacked').not.toContain('wrapped');

      // The tab's own back ("‹ Tab", BUG-019) is measured as any worded back.
      service.clear();
      harness.detectChanges();
      expect(back(element)?.getAttribute('aria-label')).toBe('Back to Tab');
      expect(bar(element).classList, "the tab's back").toContain('wrapped');

      const tabScreen = await open('/tab');
      expect(back(tabScreen)).toBeNull();
      expect(bar(tabScreen).classList, 'a tab screen').not.toContain('wrapped');
    });

    it('keeps one row when the bar has no width yet (not laid out)', async () => {
      layout.bar = 0;
      layout.back = 105;
      layout.word = 142;

      const element = await withBack('Estimates');

      expect(bar(element).classList).not.toContain('wrapped');
    });

    it("takes off the bar's padding and both gaps, with 2 px spare: 278 px fits, 280 px does not", async () => {
      layout.word = 142;
      layout.back = 68; // 2 × 68 + 142 = 278

      const element = await withBack('Estimates');
      expect(bar(element).classList, '278 px').not.toContain('wrapped');

      layout.back = 69; // 2 × 69 + 142 = 280
      resize();
      expect(bar(element).classList, '280 px').toContain('wrapped');
    });

    // The PR review: the two-row bar has no column gap, so measuring the bar's own gap there made one row look 16 px
    // roomier, and a back and title in that window switched the bar between one row and two on every frame.
    it('stays wrapped for a back and title that fit only without the gaps, though the two-row bar reports no gap', async () => {
      layout.word = 142;
      layout.back = 72; // 2 × 72 + 142 = 286: over 278 (with the gaps), under 294 (without)

      const element = await withBack('Estimates');
      expect(bar(element).classList, 'first render').toContain('wrapped');

      for (let frame = 1; frame <= 3; frame++) {
        resize();
        expect(bar(element).classList, `frame ${frame}`).toContain('wrapped');
      }
    });

    it('stays on one row frame after frame for a back and title exactly at the limit', async () => {
      layout.word = 142;
      layout.back = 68; // 2 × 68 + 142 = 278: the most that fits

      const element = await withBack('Estimates');
      for (let frame = 0; frame <= 3; frame++) {
        if (frame > 0) {
          resize();
        }
        expect(bar(element).classList, `frame ${frame}`).not.toContain('wrapped');
      }
      // The root's other styles are still the real ones, methods included.
      expect(typeof getComputedStyle(document.documentElement).getPropertyValue('color')).toBe(
        'string',
      );
    });

    // The PR review: the measurement trusts that `--bar-column-gap` is the one-row gap in both states. The specs stub the
    // bar's computed style, so this checks the header's own compiled styles instead.
    it('has styles where --bar-column-gap is set once, on .bar, used as its gap, and never changed for two rows', async () => {
      await withBack('Estimates');
      const css =
        [...document.querySelectorAll('style')]
          .map((style) => style.textContent ?? '')
          .find((text) => text.includes('--bar-column-gap')) ?? '';

      expect(css.match(/--bar-column-gap\s*:/g), 'declared once').toHaveLength(1);
      expect(css).toMatch(/\.bar[^{,]*\{[^}]*--bar-column-gap\s*:\s*var\(--spacing-2\)/);
      expect(css).toMatch(/\.bar[^{,]*\{[^}]*gap\s*:\s*var\(--bar-column-gap\)/);
      const twoRow = css.match(/\.centred[^{]*\.wrapped[^{]*\{([^}]*)\}/)?.[1] ?? '';
      expect(twoRow, 'the two-row rule').toMatch(/(^|[;\s])gap\s*:\s*0/);
      expect(twoRow, 'the two-row rule').not.toContain('--bar-column-gap');
    });

    // BUG-062: the header of Choose customer copies this spacing. back-header.spec.ts expects the same values, so a change
    // to one of the two fails a test.
    it("has the spacing of Choose customer's header on two rows", async () => {
      await withBack('Estimates');
      const css = [...document.querySelectorAll('style')]
        .map((style) => style.textContent ?? '')
        .join('');

      expect(css).toMatch(
        /\.centred[^{},]*\.wrapped[^{},]*\{[^}]*padding-block\s*:\s*0(px)? 0?\.625rem/,
      );
      expect(css).toMatch(
        /\.centred[^{},]*\.wrapped[^{},]* \.title[^{},]*\{[^}]*margin-block-start\s*:\s*calc\(var\(--spacing-2\) \* -1\)/,
      );
    });

    it('scales the gaps with the text size: at a 32 px root they take 32 px, not 16', async () => {
      layout.word = 142;
      layout.back = 64; // 2 × 64 + 142 = 270: fits at 16 px (≤ 278), not at 32 px (≤ 262)

      const element = await withBack('Estimates');
      expect(bar(element).classList, '16 px').not.toContain('wrapped');

      rootFontSize = '32px';
      resize();
      expect(bar(element).classList, '32 px').toContain('wrapped');
    });

    it("falls back to 0.5rem, never to the bar's own gap, when `--bar-column-gap` can't be read", async () => {
      barColumnGap = '';
      layout.word = 142;
      layout.back = 72; // 286: over 278 with 0.5rem gaps, under 294 with the wrapped bar's 0 px

      const element = await withBack('Estimates');
      expect(bar(element).classList).toContain('wrapped');
      resize();
      expect(bar(element).classList, 'after a resize').toContain('wrapped');
    });

    // The PR review: the write step must run after every measurement of a render, also when it measures what the render
    // before measured, because the observer may have changed the class in between.
    it('corrects the class in a render after the observer changed it, though the render measures as before', async () => {
      layout.word = 142;
      layout.back = 50;
      layout.right = 48; // 2 × 50 + 142 = 242: one row
      const element = await withBack('Job', '/plain');
      expect(bar(element).classList, 'first render').not.toContain('wrapped');

      layout.right = 69; // the bell grows (larger text): 2 × 69 + 142 = 280
      resize();
      expect(bar(element).classList, 'after the resize').toContain('wrapped');

      // No bell: one row again. The observer doesn't watch the right side, so only the render can say so.
      TestBed.inject(ScreenHeaderService).setBell(false);
      harness.detectChanges();
      expect(bar(element).classList, 'without the bell').not.toContain('wrapped');
    });

    it('measures a title of several words from the start of the first to the end of the last', async () => {
      // "New estimate" spans 142 px; "estimate" alone (90 px) would fit beside a 69 px back.
      layout.words = { New: { left: 0, width: 45 }, estimate: { left: 52, width: 90 } };
      layout.back = 69;
      const element = await withBack('Estimates');

      TestBed.inject(ScreenHeaderService).set('New estimate', null);
      harness.detectChanges();

      expect(bar(element).classList).toContain('wrapped');
    });

    it('counts the right side when it is wider than the back, and measures again when an action is given', async () => {
      layout.word = 142;
      layout.back = 50; // 2 × 50 + 142 = 242 fits
      layout.right = 69; // 2 × 69 + 142 = 280 does not
      const element = await withBack('Job', '/plain');
      TestBed.inject(ScreenHeaderService).setBell(false);
      harness.detectChanges();
      expect(bar(element).classList, 'no right side').not.toContain('wrapped');

      TestBed.inject(ScreenHeaderService).set('Inner', { label: 'Edit', run: () => undefined });
      harness.detectChanges();

      expect(bar(element).classList, 'with Edit').toContain('wrapped');
    });

    it('measures the back alone when the title is empty', async () => {
      layout.back = 140; // 2 × 140 = 280: no room even with no title
      const element = await withBack('Estimates');

      TestBed.inject(ScreenHeaderService).set('', null);
      harness.detectChanges();

      expect(bar(element).querySelectorAll('.word')).toHaveLength(0);
      expect(bar(element).classList).toContain('wrapped');
    });

    it('still measures after a render when the browser has no ResizeObserver', async () => {
      vi.stubGlobal('ResizeObserver', undefined);
      layout.back = 105;
      layout.word = 142;

      const element = await withBack('Estimates');

      expect(bar(element).classList).toContain('wrapped');
    });

    it('stops observing when the header goes away', async () => {
      await withBack('Estimates');
      expect(liveObservers()).toHaveLength(1);

      harness.fixture.destroy();

      expect(liveObservers()).toHaveLength(0);
    });
  });
});
