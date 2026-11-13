import { TestBed } from '@angular/core/testing';
import { DESKTOP_MEDIA_QUERY, ViewportService } from './viewport.service';

/** A `matchMedia` for a window `width` px wide that understands only `(min-width: N px)`. */
function stubMatchMedia(width: number) {
  const listeners = new Set<(event: MediaQueryListEvent) => void>();
  const media = {
    matches: false,
    addEventListener: vi.fn((_type: string, listener: (event: MediaQueryListEvent) => void) =>
      listeners.add(listener),
    ),
    removeEventListener: vi.fn((_type: string, listener: (event: MediaQueryListEvent) => void) =>
      listeners.delete(listener),
    ),
  };
  const matchMedia = vi.fn((query: string) => {
    const min = Number(/min-width:\s*(\d+)px/.exec(query)?.[1]);
    media.matches = width >= min;
    return media;
  });
  vi.stubGlobal('matchMedia', matchMedia);
  return {
    matchMedia,
    media,
    /** Resizes the window: tells the listeners when the answer changes, as the browser does. */
    resize(newWidth: number) {
      const before = media.matches;
      media.matches = newWidth >= 1024;
      if (media.matches !== before) {
        listeners.forEach((listener) =>
          listener({ matches: media.matches } as MediaQueryListEvent),
        );
      }
    },
  };
}

describe('ViewportService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('asks for 1024 px and up, the edge of the desktop-up mixin', () => {
    const { matchMedia } = stubMatchMedia(1440);
    TestBed.inject(ViewportService);

    expect(matchMedia).toHaveBeenCalledExactlyOnceWith(DESKTOP_MEDIA_QUERY);
    expect(DESKTOP_MEDIA_QUERY).toBe('(min-width: 1024px)');
  });

  it('is not desktop at 1023 px', () => {
    stubMatchMedia(1023);

    expect(TestBed.inject(ViewportService).isDesktop()).toBe(false);
  });

  it('is desktop at 1024 px', () => {
    stubMatchMedia(1024);

    expect(TestBed.inject(ViewportService).isDesktop()).toBe(true);
  });

  it('follows the window across 1024 px', () => {
    const viewport = stubMatchMedia(1023);
    const service = TestBed.inject(ViewportService);

    viewport.resize(1024);
    expect(service.isDesktop()).toBe(true);

    viewport.resize(1023);
    expect(service.isDesktop()).toBe(false);
  });

  it('stops listening when it is destroyed', () => {
    const { media } = stubMatchMedia(1024);
    TestBed.inject(ViewportService);

    TestBed.resetTestingModule();

    expect(media.removeEventListener).toHaveBeenCalledWith('change', expect.any(Function));
  });

  it('is the phone layout when the browser has no matchMedia (jsdom)', () => {
    vi.stubGlobal('matchMedia', undefined);

    expect(TestBed.inject(ViewportService).isDesktop()).toBe(false);
  });
});
