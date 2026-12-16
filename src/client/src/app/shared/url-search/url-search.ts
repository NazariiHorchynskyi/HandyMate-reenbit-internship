import { Location } from '@angular/common';
import { DestroyRef, Signal, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';

/** How long after the last key the search text is written into the URL as `?q=` (Design Note 2.3-T4, decision 3). */
export const SEARCH_URL_DELAY_MS = 300;

/**
 * A search text that lives in the URL as `?q=` (Design Note 2.3-T4, decision 3; extracted for the Jobs screen in
 * 3.7-T2, decision D). Shared by the Customers and Jobs tabs, so the timing code exists once.
 *
 * The rows follow each key at once (`text`); the URL is written `SEARCH_URL_DELAY_MS` after the last key, replacing the
 * entry, and other query parameters (the Jobs `tab`) are kept. A row tapped before that calls `writePending()`, so
 * ← Back from the row's screen finds the text. Another `q` in the URL (the tab bar's link without it) replaces the
 * text; the page's own writes never do, even when they end after more keys.
 *
 * Create it in an injection context (a field of the page): it reads the page's `ActivatedRoute` and ends its timer
 * when the page is destroyed.
 */
export interface UrlSearch {
  /** What is in the search field, as typed. */
  readonly text: Signal<string>;
  /** The search text without the spaces around it; empty when there is no search. */
  readonly search: Signal<string>;
  /** The Provider typed: the text changes now, the URL `SEARCH_URL_DELAY_MS` after the last key. */
  type(value: string): void;
  /**
   * A text still waiting for the URL goes into the current entry now, without a navigation of its own (it would cancel
   * the one the caller is making). Does nothing when nothing waits.
   */
  writePending(): void;
  /**
   * For a navigation the page makes itself (a tab change): stops the waiting write and returns the `q` it would have
   * written, to put into that navigation's query parameters, so the new URL already has the text.
   */
  take(): { q: string | null };
}

export function injectUrlSearch(): UrlSearch {
  const router = inject(Router);
  const route = inject(ActivatedRoute);
  const location = inject(Location);

  const text = signal(route.snapshot.queryParamMap.get('q') ?? '');
  const search = computed(() => text().trim());

  /** The URL write waiting for the end of typing. */
  let urlTimer: ReturnType<typeof setTimeout> | undefined;
  /** The last `q` this page wrote: its own navigation, which may end after more keys, never replaces the text. */
  let writtenQ: string | undefined;

  function cancelUrlWrite(): void {
    clearTimeout(urlTimer);
    urlTimer = undefined;
  }

  // Another `q` in the URL replaces the text. The page's own writes are skipped, so they change nothing while the
  // Provider types.
  route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
    const q = params.get('q') ?? '';
    if (q !== search() && q !== writtenQ) {
      cancelUrlWrite();
      // What the page wrote before no longer counts: the same `q` coming back later (Back) is a real change.
      writtenQ = undefined;
      text.set(q);
    }
  });
  inject(DestroyRef).onDestroy(cancelUrlWrite);

  return {
    text: text.asReadonly(),
    search,
    type(value: string): void {
      text.set(value);
      cancelUrlWrite();
      urlTimer = setTimeout(() => {
        urlTimer = undefined;
        writtenQ = search();
        void router.navigate([], {
          relativeTo: route,
          queryParams: { q: writtenQ || null },
          queryParamsHandling: 'merge',
          replaceUrl: true,
          // The entry is replaced, not left: it keeps its router state, as `writePending` does.
          state: stateOf(location),
        });
      }, SEARCH_URL_DELAY_MS);
    },
    writePending(): void {
      if (urlTimer === undefined) {
        return;
      }
      cancelUrlWrite();
      const url = router
        .createUrlTree([], {
          relativeTo: route,
          queryParams: { q: search() || null },
          queryParamsHandling: 'merge',
        })
        .toString();
      location.replaceState(url, '', location.getState());
    },
    take(): { q: string | null } {
      cancelUrlWrite();
      writtenQ = search();
      return { q: writtenQ || null };
    },
  };
}

/** The router state of the current entry, to keep on a write that replaces it; none when it has none. */
function stateOf(location: Location): Record<string, unknown> | undefined {
  const state: unknown = location.getState();
  return typeof state === 'object' && state !== null
    ? { ...(state as Record<string, unknown>) }
    : undefined;
}
