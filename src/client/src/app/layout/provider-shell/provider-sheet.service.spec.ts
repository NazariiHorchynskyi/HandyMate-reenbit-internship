import { Location, PlatformLocation } from '@angular/common';
import { ChangeDetectionStrategy, Component, OutputEmitterRef, Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { ProviderSheet } from './provider-routes';
import { OVERLAY_REPLACED_KEY } from '../../shared/history/history-position';
import { ToastService } from '../../shared/ui/toast/toast.service';
import { SHEET_OPEN_ERROR_MESSAGE, ProviderSheetService } from './provider-sheet.service';

@Component({ template: '', changeDetection: ChangeDetectionStrategy.OnPush })
class SheetType {}

/** Waits for the browser (jsdom traverses history in a task of its own). */
async function waitFor(done: () => boolean, what: string): Promise<void> {
  for (let i = 0; i < 100 && !done(); i++) {
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  if (!done()) {
    throw new Error(`Timed out after about 1 s waiting for: ${what}`);
  }
}

describe('ProviderSheetService', () => {
  let location: Location;
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: SheetType }]),
        ProviderSheetService,
        ToastService,
      ],
    });
    location = TestBed.inject(Location);
    router = TestBed.inject(Router);
  });

  function marked(): boolean {
    return (location.getState() as Record<string, unknown> | null)?.['providerSheet'] === true;
  }

  /** A sheet with the outputs the shell listens to; `requestClose` is a spy. */
  function fakeSheet() {
    return TestBed.runInInjectionContext(() => ({
      closed: new OutputEmitterRef<void>(),
      navigated: new OutputEmitterRef<string>(),
      requestClose: vi.fn(),
    }));
  }

  const loader = (type: Type<ProviderSheet> = SheetType as unknown as Type<ProviderSheet>) =>
    vi.fn(() => Promise.resolve(type));

  it('is closed at first and adds no history entry', () => {
    const service = TestBed.inject(ProviderSheetService);

    expect(service.isOpen()).toBe(false);
    expect(service.component()).toBeNull();
    expect(marked()).toBe(false);
  });

  it('opens with one history entry of the same URL, once, however many times it is asked', async () => {
    location.go('/jobs');
    const service = TestBed.inject(ProviderSheetService);
    const load = loader();
    const pushed = vi.spyOn(TestBed.inject(PlatformLocation), 'pushState');

    await service.open(load);
    await service.open(load);

    expect(service.isOpen()).toBe(true);
    expect(service.component()).toBe(SheetType);
    expect(load).toHaveBeenCalledOnce();
    expect(pushed).toHaveBeenCalledOnce();
    expect(location.path()).toBe('/jobs');
    expect(marked()).toBe(true);
  });

  it('goes back over its entry when the sheet closes, and the sheet is gone', async () => {
    location.go('/jobs');
    const service = TestBed.inject(ProviderSheetService);
    const back = vi.spyOn(location, 'back');
    await service.open(loader());

    service.close();

    expect(service.isOpen()).toBe(false);
    expect(service.component()).toBeNull();
    expect(back).toHaveBeenCalledOnce();
    await waitFor(() => !marked(), 'the sheet entry to be left');
    expect(location.path()).toBe('/jobs');
  });

  it('closes when the sheet emits closed', async () => {
    location.go('/jobs');
    const service = TestBed.inject(ProviderSheetService);
    const sheet = fakeSheet();
    await service.open(loader());
    service.attach(sheet);

    sheet.closed.emit();

    expect(service.isOpen()).toBe(false);
    await waitFor(() => !marked(), 'the sheet entry to be left');
  });

  it('opens the screen the sheet names in place of its entry (replaceUrl), and goes back over nothing', async () => {
    await router.navigateByUrl('/jobs');
    const service = TestBed.inject(ProviderSheetService);
    const back = vi.spyOn(location, 'back');
    const sheet = fakeSheet();
    await service.open(loader());
    service.attach(sheet);
    const platform = TestBed.inject(PlatformLocation);
    const pushed = vi.spyOn(platform, 'pushState');
    const replaced = vi.spyOn(platform, 'replaceState');

    sheet.navigated.emit('/jobs/job-1');
    await waitFor(() => router.url === '/jobs/job-1', 'the screen to open');

    expect(service.isOpen()).toBe(false);
    expect(back).not.toHaveBeenCalled();
    expect(pushed).not.toHaveBeenCalled();
    expect(replaced).toHaveBeenCalledWith(expect.anything(), '', '/jobs/job-1');
    expect(marked()).toBe(false);
  });

  it('marks the navigation that replaces its entry, so the shell history counts the screen as a new entry', async () => {
    await router.navigateByUrl('/jobs');
    const service = TestBed.inject(ProviderSheetService);
    const sheet = fakeSheet();
    await service.open(loader());
    service.attach(sheet);

    sheet.navigated.emit('/jobs/job-1');
    await waitFor(() => router.url === '/jobs/job-1', 'the screen to open');

    expect(router.lastSuccessfulNavigation()?.extras).toEqual(
      expect.objectContaining({ replaceUrl: true, state: { [OVERLAY_REPLACED_KEY]: true } }),
    );
  });

  it('asks the sheet to close on Back, and adds the entry again while the sheet stays open', async () => {
    await router.navigateByUrl('/jobs');
    router.setUpLocationChangeListener();
    const service = TestBed.inject(ProviderSheetService);
    const sheet = fakeSheet();
    await service.open(loader());
    service.attach(sheet);

    location.back();
    await waitFor(() => sheet.requestClose.mock.calls.length > 0, 'the sheet to be asked to close');
    // A changed form asks "Discard changes?" and stays open: its entry is back.
    await waitFor(marked, 'the sheet entry to be added again');

    expect(sheet.requestClose).toHaveBeenCalledOnce();
    expect(service.isOpen()).toBe(true);
    expect(location.path()).toBe('/jobs');
  });

  it('steps over its entry when it starts on it (a reload with the sheet open)', () => {
    location.go('/jobs', '', { providerSheet: true });
    const back = vi.spyOn(location, 'back');

    TestBed.inject(ProviderSheetService);

    expect(back).toHaveBeenCalledOnce();
  });

  it('closes, with its history entry gone, when the lazy load fails, and opens again later', async () => {
    location.go('/jobs');
    const service = TestBed.inject(ProviderSheetService);

    await service.open(() => Promise.reject(new Error('chunk')));

    expect(service.isOpen()).toBe(false);
    expect(service.component()).toBeNull();
    await waitFor(() => !marked(), 'the sheet entry to be left');
    expect(location.path()).toBe('/jobs');
    expect(TestBed.inject(ToastService).toast()?.message).toBe(SHEET_OPEN_ERROR_MESSAGE);
    expect(TestBed.inject(ToastService).toast()?.kind, 'the amber "!"').toBe('no-signal');

    await service.open(loader());

    expect(service.isOpen()).toBe(true);
    expect(service.component()).toBe(SheetType);
    expect(marked()).toBe(true);
  });

  it('hides the sheet when history moves over several entries to another URL, and opens again later', async () => {
    await router.navigateByUrl('/a');
    await router.navigateByUrl('/b');
    router.setUpLocationChangeListener();
    const service = TestBed.inject(ProviderSheetService);
    await service.open(loader());
    expect(marked()).toBe(true);

    // Back over the sheet's entry and /b at once.
    location.historyGo(-2);
    await waitFor(() => !service.isOpen(), 'the sheet to be hidden');

    expect(service.component()).toBeNull();
    expect(location.path()).toBe('/a');

    await service.open(loader());

    expect(service.isOpen()).toBe(true);
    expect(service.component()).toBe(SheetType);
  });

  it('closes when it is loading and Back comes, so a late sheet is never shown', async () => {
    await router.navigateByUrl('/jobs');
    router.setUpLocationChangeListener();
    const service = TestBed.inject(ProviderSheetService);
    let loaded: (type: Type<ProviderSheet>) => void = () => undefined;
    const slow = () =>
      new Promise<Type<ProviderSheet>>((resolve) => {
        loaded = resolve;
      });
    const opening = service.open(slow);

    location.back();
    await waitFor(() => !service.isOpen(), 'the opening sheet to be closed');
    loaded(SheetType as unknown as Type<ProviderSheet>);
    await opening;

    expect(service.component()).toBeNull();
  });
});
