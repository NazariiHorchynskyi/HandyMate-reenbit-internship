import { Location } from '@angular/common';
import { SpyLocation, provideLocationMocks } from '@angular/common/testing';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, RouterOutlet, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { OVERLAY_REPLACED_KEY } from '../../shared/history/history-position';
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

/** The guard of `/slow`: resolved by `openSlow`. */
let slowGate: Promise<boolean>;
let openSlow: (open: boolean) => void;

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
              { path: 'jobs/:id', component: Screen },
              { path: 'customers', component: Screen },
              // A screen the router refuses (a guard says no): its navigation is cancelled.
              { path: 'blocked', component: Screen, canActivate: [() => false] },
              // A screen whose guard waits for the test: its navigation stays on its way until `openSlow` is called.
              { path: 'slow', component: Screen, canActivate: [() => slowGate] },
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
    slowGate = new Promise((resolve) => (openSlow = resolve));
    configure();
    harness = await RouterTestingHarness.create();
  });

  function service(): AppHistoryService {
    return harness.routeDebugElement!.injector.get(AppHistoryService);
  }

  function stored(): unknown {
    return (location.getState() as Record<string, unknown> | null)?.[HISTORY_POSITION_KEY];
  }

  /** A sheet opens over the screen: `OverlayHistory` adds an entry of the same URL with no router navigation. */
  function sheetEntry(): void {
    location.go(location.path(), '', { ...(location.getState() as object), sheet: true });
  }

  /** The sheet is done (New job's `navigated`): `url` replaces its entry, marked as `ProviderSheetService` does. */
  async function replaceSheetEntry(url: string): Promise<void> {
    await router.navigateByUrl(url, { replaceUrl: true, state: { [OVERLAY_REPLACED_KEY]: true } });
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

  it('counts a screen that replaced a sheet entry as a new entry (/jobs → /customers → sheet → /jobs/1 in its place)', async () => {
    await harness.navigateByUrl('/jobs');
    await harness.navigateByUrl('/customers');
    sheetEntry();

    await replaceSheetEntry('/jobs/job-1');

    expect(service().position()).toBe(2);
    expect(stored()).toBe(2);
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

    it('works again after a navigation that was skipped (the same URL) while it was going back', async () => {
      await harness.navigateByUrl('/more');
      await harness.navigateByUrl('/more/account');
      // A Back that never arrives: only a navigation that ends, fails, is cancelled or is skipped clears the guard.
      const back = vi.spyOn(location, 'back').mockImplementation(() => undefined);
      service().back('/more');
      expect(back).toHaveBeenCalledOnce();

      await router.navigateByUrl('/more/account');
      service().back('/more');

      expect(back).toHaveBeenCalledTimes(2);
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

  /*
   * After a Job is deleted (Design Note 3.6-T2, decision E2): back to the Jobs list when it is the entry before, else
   * the Jobs list in place of the current entry, so Back never returns to the deleted Job.
   */
  describe('the double-tap guard', () => {
    it('is not cleared by a navigation that was already on its way when Back was tapped', async () => {
      await harness.navigateByUrl('/more');
      await harness.navigateByUrl('/more/account');
      const back = vi.spyOn(location, 'back').mockImplementation(() => undefined);
      // A navigation that started before the tap, and ends after it.
      const earlier = router.navigateByUrl('/slow');
      await settle();

      service().back('/more');
      openSlow(true);
      await earlier;
      await settle();
      service().back('/more');

      expect(back).toHaveBeenCalledOnce();
    });

    it('is cleared by the navigation the tap started, also when it is skipped (the same URL)', async () => {
      await harness.navigateByUrl('/more');
      await harness.navigateByUrl('/more/account');
      const back = vi.spyOn(location, 'back').mockImplementation(() => undefined);

      service().back('/more');
      await router.navigateByUrl('/more/account');
      service().back('/more');

      expect(back).toHaveBeenCalledTimes(2);
    });
  });

  describe('backTo', () => {
    it('resolves true once the screen is open, both ways', async () => {
      await harness.navigateByUrl('/jobs');
      await harness.navigateByUrl('/jobs/job-1');
      const wentBack = service().backTo('/jobs');
      await settle();
      await expect(wentBack).resolves.toBe(true);

      await harness.navigateByUrl('/more');
      await harness.navigateByUrl('/jobs/job-2');
      const replaced = service().backTo('/jobs');
      await settle();
      await expect(replaced).resolves.toBe(true);
      expect(router.url).toBe('/jobs');
    });

    it('resolves false when the navigation is cancelled, and the next Back works again', async () => {
      await harness.navigateByUrl('/more');
      await harness.navigateByUrl('/jobs/job-1');

      const opened = service().backTo('/blocked');
      await settle();

      await expect(opened).resolves.toBe(false);
      expect(router.url).toBe('/jobs/job-1');
      const back = vi.spyOn(location, 'back');
      service().back('/jobs');
      expect(back).toHaveBeenCalledOnce();
    });

    it('resolves false at once while a Back is already on its way, and does nothing', async () => {
      await harness.navigateByUrl('/jobs');
      await harness.navigateByUrl('/jobs/job-1');
      const back = vi.spyOn(location, 'back').mockImplementation(() => undefined);
      const navigate = vi.spyOn(router, 'navigateByUrl');
      service().back('/jobs');

      await expect(service().backTo('/jobs')).resolves.toBe(false);

      expect(back).toHaveBeenCalledOnce();
      expect(navigate).not.toHaveBeenCalled();
    });

    it('goes back in the browser history when the entry before is that screen (/jobs → /jobs/1 → backTo /jobs)', async () => {
      await harness.navigateByUrl('/jobs');
      await harness.navigateByUrl('/jobs/job-1');
      const back = vi.spyOn(location, 'back');
      const navigate = vi.spyOn(router, 'navigateByUrl');

      service().backTo('/jobs');
      await settle();

      expect(back).toHaveBeenCalledOnce();
      expect(navigate).not.toHaveBeenCalled();
      expect(router.url).toBe('/jobs');
      expect(service().position()).toBe(0);
    });

    it('compares the path only: a query or a fragment on the entry before still counts', async () => {
      await harness.navigateByUrl('/jobs?search=oak#list');
      await harness.navigateByUrl('/jobs/job-1');
      const back = vi.spyOn(location, 'back');

      service().backTo('/jobs');
      await settle();

      expect(back).toHaveBeenCalledOnce();
      expect(router.url).toBe('/jobs?search=oak#list');
    });

    it('with another screen before it, opens the screen in place of the current entry (/more → /jobs/1)', async () => {
      await harness.navigateByUrl('/more');
      await harness.navigateByUrl('/jobs/job-1');
      const back = vi.spyOn(location, 'back');

      service().backTo('/jobs');
      await settle();

      expect(back).not.toHaveBeenCalled();
      expect(router.url).toBe('/jobs');
      expect(location.urlChanges.at(-1)).toBe('replace: /jobs');
      expect(service().position()).toBe(1);
    });

    it('opened directly, opens the screen in place of the current entry', async () => {
      await harness.navigateByUrl('/jobs/job-1');
      const back = vi.spyOn(location, 'back');

      service().backTo('/jobs');
      await settle();

      expect(back).not.toHaveBeenCalled();
      expect(router.url).toBe('/jobs');
      expect(location.urlChanges.at(-1)).toBe('replace: /jobs');
      expect(service().position()).toBe(0);
    });

    it('reads the entry that replaced the one before (/more → /more/account, replaced by /jobs → /jobs/1)', async () => {
      await harness.navigateByUrl('/more');
      await harness.navigateByUrl('/more/account');
      await router.navigateByUrl('/jobs', { replaceUrl: true });
      await harness.navigateByUrl('/jobs/job-1');
      const back = vi.spyOn(location, 'back');

      service().backTo('/jobs');
      await settle();

      expect(back).toHaveBeenCalledOnce();
      expect(router.url).toBe('/jobs');
    });

    /*
     * A Job made with Add job: the sheet's entry (no router navigation) is replaced by the Job, which is a new entry
     * after the screen Add job was tapped on, not that screen's position.
     */
    it('after Add job on another screen, opens the screen in place of the Job (/jobs → /customers → sheet → /jobs/1)', async () => {
      await harness.navigateByUrl('/jobs');
      await harness.navigateByUrl('/customers');
      sheetEntry();
      await replaceSheetEntry('/jobs/job-1');
      const back = vi.spyOn(location, 'back');

      service().backTo('/jobs');
      await settle();

      expect(back).not.toHaveBeenCalled();
      expect(router.url).toBe('/jobs');
      expect(location.urlChanges.at(-1)).toBe('replace: /jobs');
      expect(service().position()).toBe(2);

      // Back from the Jobs list returns to the screen Add job was tapped on, never to the Job.
      back.mockRestore();
      location.back();
      await settle();
      expect(router.url).toBe('/customers');
    });

    it('after Add job on the Jobs list, goes back to it (/jobs → sheet → /jobs/1)', async () => {
      await harness.navigateByUrl('/jobs');
      sheetEntry();
      await replaceSheetEntry('/jobs/job-1');
      const back = vi.spyOn(location, 'back');

      service().backTo('/jobs');
      await settle();

      expect(back).toHaveBeenCalledOnce();
      expect(router.url).toBe('/jobs');
      expect(service().position()).toBe(0);
    });

    it('knows the entry before after the browser went Back and Forward to it', async () => {
      await harness.navigateByUrl('/jobs');
      await harness.navigateByUrl('/jobs/job-1');
      location.back();
      await settle();
      location.forward();
      await settle();
      expect(router.url).toBe('/jobs/job-1');
      const back = vi.spyOn(location, 'back');

      service().backTo('/jobs');
      await settle();

      expect(back).toHaveBeenCalledOnce();
      expect(router.url).toBe('/jobs');
    });

    it('after a reload, does not know the entry before, so opens the screen in place of the current entry', async () => {
      await harness.navigateByUrl('/jobs');
      await harness.navigateByUrl('/jobs/job-1');
      const state = location.getState();

      TestBed.resetTestingModule();
      configure();
      location.setInitialPath('/jobs/job-1');
      location.replaceState('/jobs/job-1', '', state);
      harness = await RouterTestingHarness.create();
      router.initialNavigation();
      await settle();
      await harness.fixture.whenStable();
      expect(service().position()).toBe(1);
      const back = vi.spyOn(location, 'back');

      service().backTo('/jobs');
      await settle();

      expect(back).not.toHaveBeenCalled();
      expect(router.url).toBe('/jobs');
      expect(location.urlChanges.at(-1)).toBe('replace: /jobs');
    });

    it('ignores a quick second call, before the first has ended, both ways', async () => {
      await harness.navigateByUrl('/jobs');
      await harness.navigateByUrl('/jobs/job-1');
      const back = vi.spyOn(location, 'back');

      service().backTo('/jobs');
      service().backTo('/jobs');
      service().back('/jobs');
      await settle();

      expect(back).toHaveBeenCalledOnce();
      expect(router.url).toBe('/jobs');

      await harness.navigateByUrl('/more');
      await harness.navigateByUrl('/jobs/job-2');
      const navigate = vi.spyOn(router, 'navigateByUrl');

      service().backTo('/jobs');
      service().backTo('/jobs');
      await settle();

      expect(navigate).toHaveBeenCalledOnce();
      expect(router.url).toBe('/jobs');
      expect(back).toHaveBeenCalledOnce();

      // Once the first has ended, the next call works again.
      await harness.navigateByUrl('/jobs/job-3');
      service().backTo('/jobs');
      await settle();

      expect(back).toHaveBeenCalledTimes(2);
    });
  });

  describe('backTo with steps', () => {
    it('goes back that many entries when the recorded entry there is the screen (/jobs/1 → /customers → /more/account)', async () => {
      await harness.navigateByUrl('/jobs/job-1');
      await harness.navigateByUrl('/customers');
      await harness.navigateByUrl('/more/account');
      const go = vi.spyOn(location, 'historyGo');

      const done = service().backTo('/jobs/job-1', 2);
      await settle();

      await expect(done).resolves.toBe(true);
      expect(go).toHaveBeenCalledExactlyOnceWith(-2);
      expect(router.url).toBe('/jobs/job-1');
      expect(service().position()).toBe(0);
    });

    it('opens the screen in place of the current entry when the entry that many back is another screen', async () => {
      await harness.navigateByUrl('/more');
      await harness.navigateByUrl('/customers');
      await harness.navigateByUrl('/more/account');
      const go = vi.spyOn(location, 'historyGo');

      const done = service().backTo('/jobs/job-1', 2);
      await settle();

      await expect(done).resolves.toBe(true);
      expect(go).not.toHaveBeenCalled();
      expect(router.url).toBe('/jobs/job-1');
      expect(location.urlChanges.at(-1)).toBe('replace: /jobs/job-1');
    });

    it('opens the screen in place when fewer entries are recorded than the steps', async () => {
      await harness.navigateByUrl('/more/account');
      const go = vi.spyOn(location, 'historyGo');

      service().backTo('/jobs/job-1', 2);
      await settle();

      expect(go).not.toHaveBeenCalled();
      expect(router.url).toBe('/jobs/job-1');
    });
  });

  it('reads a navigation that ended before it was created', async () => {
    await harness.navigateByUrl('/more');

    const late = TestBed.runInInjectionContext(() => new AppHistoryService());

    expect(late.position()).toBe(0);
  });
});
