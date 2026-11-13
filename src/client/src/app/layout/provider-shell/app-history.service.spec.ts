import { Location } from '@angular/common';
import { SpyLocation, provideLocationMocks } from '@angular/common/testing';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, RouterOutlet, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { AppHistoryService, HISTORY_POSITION_KEY } from './app-history.service';

/** Stands in for `ProviderShell`: provides the service and creates it inside its first navigation. */
@Component({
  selector: 'app-shell',
  imports: [RouterOutlet],
  providers: [AppHistoryService],
  template: '<router-outlet />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Shell {
  readonly history = inject(AppHistoryService);
}

@Component({
  selector: 'app-screen',
  template: '<p>Screen</p>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Screen {}

/** Lets the router handle a popstate: it reacts to it in a `setTimeout`. */
async function settle(): Promise<void> {
  for (let i = 0; i < 3; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

describe('AppHistoryService', () => {
  let harness: RouterTestingHarness;
  let location: SpyLocation;
  let router: Router;

  function configure(): void {
    TestBed.configureTestingModule({
      providers: [
        provideLocationMocks(),
        provideRouter([
          {
            path: '',
            component: Shell,
            children: [
              { path: 'more', component: Screen },
              { path: 'more/account', component: Screen },
              { path: 'jobs', component: Screen },
            ],
          },
        ]),
      ],
    });
    location = TestBed.inject(Location) as SpyLocation;
    router = TestBed.inject(Router);
    // The app does this in its initial navigation, which the harness skips: the router follows browser Back.
    router.setUpLocationChangeListener();
  }

  beforeEach(async () => {
    configure();
    harness = await RouterTestingHarness.create();
  });

  function service(): AppHistoryService {
    return harness.routeDebugElement!.injector.get(AppHistoryService);
  }

  function stored(): unknown {
    return (location.getState() as Record<string, unknown> | null)?.[HISTORY_POSITION_KEY];
  }

  it('gives the first entry the shell sees position 0, next to the router fields', async () => {
    await harness.navigateByUrl('/more');

    expect(service().position()).toBe(0);
    expect(stored()).toBe(0);
    expect(location.getState()).toEqual(expect.objectContaining({ navigationId: 1 }));
  });

  it('gives a new entry the previous position + 1, and a replaced entry the previous position', async () => {
    await harness.navigateByUrl('/more');
    await harness.navigateByUrl('/more/account');
    expect(service().position()).toBe(1);
    expect(stored()).toBe(1);

    await router.navigateByUrl('/jobs', { replaceUrl: true });
    expect(service().position()).toBe(1);
    expect(stored()).toBe(1);
  });

  it('keeps the stored position when the browser goes Back and Forward', async () => {
    await harness.navigateByUrl('/more');
    await harness.navigateByUrl('/more/account');

    location.back();
    await settle();
    expect(router.url).toBe('/more');
    expect(service().position()).toBe(0);
    expect(stored()).toBe(0);

    location.forward();
    await settle();
    expect(router.url).toBe('/more/account');
    expect(service().position()).toBe(1);
  });

  it('ignores a navigation that skips the location change', async () => {
    await harness.navigateByUrl('/more');
    await router.navigateByUrl('/jobs', { skipLocationChange: true });

    expect(service().position()).toBe(0);
  });

  describe('back', () => {
    it('with a screen before it, goes back in the browser history (/more → /more/account → ←)', async () => {
      await harness.navigateByUrl('/more');
      await harness.navigateByUrl('/more/account');
      const back = vi.spyOn(location, 'back');

      service().back('/more');
      await settle();

      expect(back).toHaveBeenCalledOnce();
      expect(router.url).toBe('/more');
    });

    it('goes back once on a quick double tap, before the first Back has ended', async () => {
      await harness.navigateByUrl('/more');
      await harness.navigateByUrl('/more/account');
      const back = vi.spyOn(location, 'back');

      service().back('/more');
      service().back('/more');
      await settle();

      expect(back).toHaveBeenCalledOnce();
      expect(router.url).toBe('/more');
      expect(service().position()).toBe(0);
    });

    it('opened directly, goes to the fallback in place of the current entry', async () => {
      await harness.navigateByUrl('/more/account');
      const back = vi.spyOn(location, 'back');

      service().back('/more');
      await settle();

      expect(back).not.toHaveBeenCalled();
      expect(router.url).toBe('/more');
      expect(location.urlChanges.at(-1)).toBe('replace: /more');
      expect(service().position()).toBe(0);
    });

    it('after a reload, still goes back in the browser history', async () => {
      await harness.navigateByUrl('/more');
      await harness.navigateByUrl('/more/account');
      const state = location.getState();

      // A reload: a new app on the same history entry, which still holds the router's and the service's fields.
      TestBed.resetTestingModule();
      configure();
      location.setInitialPath('/more/account');
      location.replaceState('/more/account', '', state);
      harness = await RouterTestingHarness.create();
      router.initialNavigation();
      await settle();
      await harness.fixture.whenStable();
      expect(router.url).toBe('/more/account');
      expect(service().position()).toBe(1);

      const back = vi.spyOn(location, 'back');
      service().back('/more');

      expect(back).toHaveBeenCalledOnce();
    });
  });

  it('reads a navigation that ended before it was created', async () => {
    await harness.navigateByUrl('/more');

    const late = TestBed.runInInjectionContext(() => new AppHistoryService());

    expect(late.position()).toBe(0);
  });
});
