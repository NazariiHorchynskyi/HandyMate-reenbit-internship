import { ErrorHandler } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SwUpdate, VersionEvent } from '@angular/service-worker';
import { Subject } from 'rxjs';
import { BannerOutlet } from '../shared/ui/banner/banner-outlet';
import { APP_UPDATE_BANNER_SOURCE } from './app-update-banner';
import { RELOAD_PAGE } from './app-update.service';

/** A stand-in for Angular's `SwUpdate`: jsdom has no service worker. */
function fakeSwUpdate(isEnabled = true) {
  return {
    isEnabled,
    versionUpdates: new Subject<VersionEvent>(),
    checkForUpdate: vi.fn<() => Promise<boolean>>().mockResolvedValue(false),
    activateUpdate: vi.fn<() => Promise<boolean>>().mockResolvedValue(true),
  };
}

async function settle(): Promise<void> {
  for (let i = 0; i < 5; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

describe('the "new version" banner', () => {
  let swUpdate: ReturnType<typeof fakeSwUpdate>;
  const reloadPage = vi.fn();
  const handleError = vi.fn();

  function render(): HTMLElement {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: SwUpdate, useValue: swUpdate },
        { provide: RELOAD_PAGE, useValue: reloadPage },
        { provide: ErrorHandler, useValue: { handleError } },
        // As in ProviderShell.
        APP_UPDATE_BANNER_SOURCE,
      ],
    });
    const fixture = TestBed.createComponent(BannerOutlet);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  function newVersionReady(): void {
    swUpdate.versionUpdates.next({
      type: 'VERSION_READY',
      currentVersion: { hash: 'old' },
      latestVersion: { hash: 'new' },
    });
    TestBed.tick();
  }

  const banners = (host: HTMLElement) => host.querySelectorAll('app-banner');
  const actions = (host: HTMLElement) => host.querySelectorAll<HTMLElement>('.action');

  beforeEach(() => {
    swUpdate = fakeSwUpdate();
    reloadPage.mockReset();
    handleError.mockReset();
  });

  it('shows "A new version is ready." with Reload when a new version is ready', () => {
    const host = render();

    newVersionReady();

    expect(banners(host)).toHaveLength(1);
    expect(host.textContent).toContain('A new version is ready.');
    expect(actions(host)[0].textContent?.trim()).toBe('Reload');
    expect(banners(host)[0].classList).toContain('banner-info');
  });

  it('Reload switches to the new version and reloads the page', async () => {
    const host = render();
    newVersionReady();

    actions(host)[0].click();
    await settle();

    expect(swUpdate.activateUpdate).toHaveBeenCalledOnce();
    expect(reloadPage).toHaveBeenCalledOnce();
    expect(handleError).not.toHaveBeenCalled();
  });

  it('shows nothing when there is no new version', () => {
    const host = render();

    swUpdate.versionUpdates.next({ type: 'NO_NEW_VERSION_DETECTED', version: { hash: 'old' } });
    TestBed.tick();

    expect(banners(host)).toHaveLength(0);
  });

  it('shows nothing when the service worker is off (development, unsupported browser)', () => {
    swUpdate = fakeSwUpdate(false);
    const host = render();

    newVersionReady();

    expect(banners(host)).toHaveLength(0);
  });

  it('has only the Reload action and is not shown twice', () => {
    const host = render();

    newVersionReady();
    newVersionReady();

    expect(banners(host)).toHaveLength(1);
    expect(actions(host)).toHaveLength(1);
    expect(host.querySelector('a')).toBeNull();
  });
});
