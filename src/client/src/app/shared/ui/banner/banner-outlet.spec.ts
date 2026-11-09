import { ErrorHandler, WritableSignal, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { APP_BANNER_SOURCES, AppBanner } from './app-banner';
import { BannerOutlet } from './banner-outlet';

function banner(id: string, priority: number, extra: Partial<AppBanner> = {}): AppBanner {
  return { id, variant: 'info', message: `Banner ${id}.`, priority, ...extra };
}

/** A promise with its resolve and reject in hand. */
function deferred() {
  let resolve!: () => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('BannerOutlet', () => {
  let fixture: ComponentFixture<BannerOutlet>;
  let handleError: ReturnType<typeof vi.fn>;

  function setUp(...sources: WritableSignal<AppBanner | null>[]) {
    handleError = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ErrorHandler, useValue: { handleError } },
        ...sources.map((source) => ({
          provide: APP_BANNER_SOURCES,
          multi: true,
          useValue: source.asReadonly(),
        })),
      ],
    });
    fixture = TestBed.createComponent(BannerOutlet);
    fixture.detectChanges();
  }

  function banners(): HTMLElement[] {
    return [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('app-banner')];
  }

  function texts(): string[] {
    return banners().map((element) => element.querySelector('.text')?.textContent?.trim() ?? '');
  }

  function button(): HTMLButtonElement {
    return banners()[0].querySelector('button')!;
  }

  async function settle() {
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('renders nothing when no source is provided', () => {
    setUp();

    expect(banners()).toEqual([]);
  });

  it('drops the null sources and shows the rest, highest priority first', () => {
    setUp(signal(null), signal(banner('low', 10)), signal(banner('high', 30)));

    expect(texts()).toEqual(['Banner high.', 'Banner low.']);
  });

  it('keeps the provider order for equal priorities', () => {
    setUp(signal(banner('a', 10)), signal(banner('b', 10)), signal(banner('c', 20)));

    expect(texts()).toEqual(['Banner c.', 'Banner a.', 'Banner b.']);
  });

  it('shows each banner with its variant and a status role', () => {
    setUp(signal(banner('past-due', 10, { variant: 'warning' })));

    expect(banners()[0].classList).toContain('banner-warning');
    expect(banners()[0].getAttribute('role')).toBe('status');
  });

  it('removes a banner when its source turns null, and shows it again when it returns', () => {
    const source = signal<AppBanner | null>(banner('a', 10));
    setUp(source, signal(banner('b', 5)));

    source.set(null);
    fixture.detectChanges();
    expect(texts()).toEqual(['Banner b.']);

    source.set(banner('a', 10));
    fixture.detectChanges();
    expect(texts()).toEqual(['Banner a.', 'Banner b.']);
  });

  it('shows a link action as a link', () => {
    setUp(signal(banner('a', 10, { action: { label: 'Update card', link: '/billing' } })));

    const link = banners()[0].querySelector('a');
    expect(link?.getAttribute('href')).toBe('/billing');
    expect(link?.textContent?.trim()).toBe('Update card');
    expect(banners()[0].querySelector('button')).toBeNull();
  });

  it('keeps the banner busy while run is pending and runs it once at a time', async () => {
    const pending = deferred();
    const run = vi.fn(() => pending.promise);
    setUp(signal(banner('a', 10, { action: { label: 'Resend confirmation', run } })));

    // Both taps land while the button is still enabled, so the outlet's own guard stops the second.
    button().click();
    button().click();
    expect(run).toHaveBeenCalledTimes(1);

    fixture.detectChanges();
    expect(button().disabled).toBe(true);
    expect(button().getAttribute('aria-busy')).toBe('true');

    pending.resolve();
    await settle();

    expect(button().disabled).toBe(false);
    button().click();
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('makes only the tapped banner busy', () => {
    const run = vi.fn(() => new Promise<void>(() => undefined));
    setUp(
      signal(banner('a', 20, { action: { label: 'Do A', run } })),
      signal(banner('b', 10, { action: { label: 'Do B', run } })),
    );

    button().click();
    fixture.detectChanges();

    const [first, second] = banners().map((element) => element.querySelector('button')!);
    expect(first.disabled).toBe(true);
    expect(second.disabled).toBe(false);
  });

  it('ends busy when run rejects, reports the error and keeps working', async () => {
    const failure = new Error('Network');
    const pending = deferred();
    const run = vi.fn(() => pending.promise);
    setUp(signal(banner('a', 10, { action: { label: 'Resend confirmation', run } })));

    button().click();
    pending.reject(failure);
    await settle();

    expect(handleError).toHaveBeenCalledWith(failure);
    expect(button().disabled).toBe(false);

    button().click();
    expect(run).toHaveBeenCalledTimes(2);
  });
});
