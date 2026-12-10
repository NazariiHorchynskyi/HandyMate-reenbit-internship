import { Location } from '@angular/common';
import { SpyLocation, provideLocationMocks } from '@angular/common/testing';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By, Title } from '@angular/platform-browser';
import { Router, RouterOutlet, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Icon } from '../../../shared/ui/icon/icon';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { AppHistoryService } from '../app-history.service';
import { NOTIFICATIONS_COMING_SOON, ScreenHeader } from './screen-header';
import { ScreenHeaderService } from './screen-header.service';

/** Stands in for `ProviderShell`: provides what the header uses, and creates the history in its first navigation. */
@Component({
  selector: 'app-host',
  imports: [RouterOutlet, ScreenHeader],
  providers: [AppHistoryService, ToastService],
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

/** Lets the router handle a popstate: it reacts to it in a `setTimeout`. */
async function settle(): Promise<void> {
  for (let i = 0; i < 3; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

describe('ScreenHeader', () => {
  let harness: RouterTestingHarness;
  let location: SpyLocation;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideLocationMocks(),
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

  function back(element: HTMLElement): HTMLButtonElement | null {
    return element.querySelector<HTMLButtonElement>('button.back');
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

  it('below a tab, shows the title of the deepest route and a Back button', async () => {
    const element = await open('/tab/inner');

    expect(element.querySelector('h1')?.textContent?.trim()).toBe('Inner');
    expect(TestBed.inject(Title).getTitle()).toBe('Inner');
    const button = back(element)!;
    expect(button.getAttribute('type')).toBe('button');
    expect(button.getAttribute('aria-label')).toBe('Back');
    expect(button.querySelector('app-icon')).not.toBeNull();
  });

  it('puts Back, the title, then the bell in the bar', async () => {
    const element = await open('/tab/inner');

    const bar = element.querySelector('.bar')!;
    expect([...bar.children].map((child) => child.className.split(' ')[0])).toEqual([
      'icon-button',
      'title',
      'icon-button',
    ]);
    expect(bar.firstElementChild).toBe(back(element));
    expect(bar.lastElementChild).toBe(bell(element));
  });

  it('shows the title and action a screen gives it instead of the route title and the bell', async () => {
    const element = await open('/tab/inner');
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

    expect(element.querySelector('h1')?.textContent?.trim()).toBe('Inner');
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

  it('shows a worded back named "Back to Home" with a centred title when a screen gives one, and ← after clear', async () => {
    const element = await open('/tab/inner');
    const service = TestBed.inject(ScreenHeaderService);

    service.setBack({ label: 'Home', url: '/home' });
    harness.detectChanges();

    const worded = [...element.querySelectorAll<HTMLElement>('a, button')].find(
      (control) => control.textContent?.trim() === 'Home',
    );
    expect(worded?.getAttribute('aria-label')).toBe('Back to Home');
    expect(back(element)).toBeNull();
    expect(element.querySelector('.bar')?.classList).toContain('centred');
    expect(element.querySelector('h1')?.textContent?.trim()).toBe('Inner');

    service.clear();
    harness.detectChanges();

    expect(service.back()).toBeNull();
    expect(
      [...element.querySelectorAll('a, button')].some((c) => c.textContent?.trim() === 'Home'),
    ).toBe(false);
    expect(element.querySelector('.bar')?.classList).not.toContain('centred');
    expect(back(element)?.getAttribute('aria-label')).toBe('Back');
    expect(bell(element)).not.toBeNull();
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

  describe('the bell', () => {
    it('is a button named Notifications with the bell icon, on every screen', async () => {
      for (const path of ['/tab', '/tab/inner', '/plain']) {
        const button = bell(await open(path))!;
        expect(button.getAttribute('type')).toBe('button');
        expect(button.getAttribute('aria-label')).toBe('Notifications');
        const icon = harness.routeDebugElement!.query(By.css('button.bell app-icon'));
        expect((icon.componentInstance as Icon).name()).toBe('bell');
      }
    });

    it('shows the toast "Coming soon" and does nothing else', async () => {
      const element = await open('/tab');
      const toast = harness.routeDebugElement!.injector.get(ToastService);

      bell(element)!.click();

      expect(toast.toast()?.message).toBe(NOTIFICATIONS_COMING_SOON);
      expect(NOTIFICATIONS_COMING_SOON).toBe('Coming soon');
      expect(url()).toBe('/tab');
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
      const element = await open('/tab/inner');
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
      const element = await open('/tab/inner');

      TestBed.inject(ScreenHeaderService).setBell(false);
      harness.detectChanges();

      expect(bell(element)).toBeNull();
      expect(named(element, 'Notifications')).toBeNull();
      expect(named(element, 'More actions')).toBeNull();
      expect(back(element)).not.toBeNull();
      expect(element.querySelector('h1')?.textContent?.trim()).toBe('Inner');
    });

    it('goes back to the bell when the screen clears what it gave', async () => {
      const element = await open('/tab/inner');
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

    it('without them is the header as before: ← Back below a tab, the bell and no "More actions"', async () => {
      const element = await open('/tab/inner');

      expect(back(element)).not.toBeNull();
      expect(bell(element)).not.toBeNull();
      expect(named(element, 'More actions')).toBeNull();
    });
  });
});
