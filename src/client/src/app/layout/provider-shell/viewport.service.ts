import { DOCUMENT, DestroyRef, Injectable, inject, signal } from '@angular/core';

/**
 * The desktop layout: 1024 px and up. The same edge as `$desktop-min` in `styles/_breakpoints.scss` (the
 * `desktop-up` and `below-desktop` mixins); change both together.
 */
export const DESKTOP_MEDIA_QUERY = '(min-width: 1024px)';

/**
 * Whether the window is in the desktop layout, for what CSS cannot do alone: the shell puts the navigation before
 * `<main>` on desktop (the rail is read first) and after it below 1024 px (the tab bar is read last).
 *
 * It follows `matchMedia`, so browser zoom moves it like the media queries. Without `matchMedia` (jsdom) it is
 * `false`, the phone layout.
 */
@Injectable({ providedIn: 'root' })
export class ViewportService {
  private readonly desktop = signal(false);

  /** `true` from 1024 px, `false` below. */
  readonly isDesktop = this.desktop.asReadonly();

  constructor() {
    const view = inject(DOCUMENT).defaultView;
    if (typeof view?.matchMedia !== 'function') {
      return;
    }

    const media = view.matchMedia(DESKTOP_MEDIA_QUERY);
    this.desktop.set(media.matches);
    const onChange = (event: MediaQueryListEvent) => this.desktop.set(event.matches);
    media.addEventListener('change', onChange);
    inject(DestroyRef).onDestroy(() => media.removeEventListener('change', onChange));
  }
}
