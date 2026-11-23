import { TestBed } from '@angular/core/testing';
import { SwUpdate, VersionEvent } from '@angular/service-worker';
import { Subject } from 'rxjs';
import { AppUpdateService, RELOAD_PAGE } from './app-update.service';

const VERSION_READY: VersionEvent = {
  type: 'VERSION_READY',
  currentVersion: { hash: 'old' },
  latestVersion: { hash: 'new' },
};

/** A stand-in for Angular's `SwUpdate`: jsdom has no service worker. */
function fakeSwUpdate(isEnabled = true) {
  return {
    isEnabled,
    versionUpdates: new Subject<VersionEvent>(),
    checkForUpdate: vi.fn<() => Promise<boolean>>().mockResolvedValue(false),
    activateUpdate: vi.fn<() => Promise<boolean>>().mockResolvedValue(true),
  };
}

describe('AppUpdateService', () => {
  let swUpdate: ReturnType<typeof fakeSwUpdate>;
  const reloadPage = vi.fn();
  let visibility: DocumentVisibilityState;

  function setUp(provideSwUpdate = true): AppUpdateService {
    TestBed.configureTestingModule({
      providers: [
        ...(provideSwUpdate ? [{ provide: SwUpdate, useValue: swUpdate }] : []),
        { provide: RELOAD_PAGE, useValue: reloadPage },
      ],
    });
    return TestBed.inject(AppUpdateService);
  }

  function becomeVisible(state: DocumentVisibilityState = 'visible'): void {
    visibility = state;
    document.dispatchEvent(new Event('visibilitychange'));
  }

  beforeEach(() => {
    swUpdate = fakeSwUpdate();
    reloadPage.mockReset();
    visibility = 'visible';
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => visibility,
    });
  });

  afterEach(() => {
    delete (document as { visibilityState?: unknown }).visibilityState;
  });

  it('is not ready until a new version is ready', () => {
    const service = setUp();

    expect(service.updateReady()).toBe(false);

    swUpdate.versionUpdates.next({ type: 'VERSION_DETECTED', version: { hash: 'new' } });
    swUpdate.versionUpdates.next({ type: 'NO_NEW_VERSION_DETECTED', version: { hash: 'old' } });
    expect(service.updateReady()).toBe(false);

    swUpdate.versionUpdates.next(VERSION_READY);
    expect(service.updateReady()).toBe(true);
  });

  it('stays ready after a second new version', () => {
    const service = setUp();

    swUpdate.versionUpdates.next(VERSION_READY);
    swUpdate.versionUpdates.next(VERSION_READY);

    expect(service.updateReady()).toBe(true);
  });

  it('asks the worker to check when the page becomes visible again, not when it is hidden', () => {
    setUp();

    becomeVisible('hidden');
    expect(swUpdate.checkForUpdate).not.toHaveBeenCalled();

    becomeVisible();
    expect(swUpdate.checkForUpdate).toHaveBeenCalledOnce();
  });

  it('ignores a failed check', async () => {
    const service = setUp();
    swUpdate.checkForUpdate.mockRejectedValue(new Error('offline'));

    becomeVisible();
    await Promise.resolve();

    expect(service.updateReady()).toBe(false);
  });

  it('does nothing when the service worker is off', () => {
    swUpdate = fakeSwUpdate(false);
    const service = setUp();

    swUpdate.versionUpdates.next(VERSION_READY);
    becomeVisible();

    expect(service.updateReady()).toBe(false);
    expect(swUpdate.checkForUpdate).not.toHaveBeenCalled();
  });

  it('does nothing when the service worker is not provided (development, tests)', async () => {
    const service = setUp(false);

    becomeVisible();
    await service.reload();

    expect(service.updateReady()).toBe(false);
    expect(reloadPage).toHaveBeenCalledOnce();
  });

  it('stops listening for visibility when destroyed', () => {
    setUp();

    TestBed.resetTestingModule();
    becomeVisible();

    expect(swUpdate.checkForUpdate).not.toHaveBeenCalled();
  });

  it('Reload switches to the new version, then reloads the page', async () => {
    const service = setUp();
    const order: string[] = [];
    swUpdate.activateUpdate.mockImplementation(async () => {
      order.push('activate');
      return true;
    });
    reloadPage.mockImplementation(() => order.push('reload'));

    await service.reload();

    expect(order).toEqual(['activate', 'reload']);
  });

  it('Reload reloads the page even when switching fails', async () => {
    const service = setUp();
    swUpdate.activateUpdate.mockRejectedValue(new Error('no update'));

    await service.reload();

    expect(reloadPage).toHaveBeenCalledOnce();
  });
});
