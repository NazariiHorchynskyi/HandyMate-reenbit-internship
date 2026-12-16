import { DOCUMENT } from '@angular/common';
import { DestroyRef, inject } from '@angular/core';
import { Meta } from '@angular/platform-browser';

/** The robots meta of the page, as `Meta` finds it. */
const ROBOTS_SELECTOR = "name='robots'";

/** The Provider app's install tags in `index.html`: the web app manifest and the iOS app title. */
const INSTALL_TAGS_SELECTOR = 'link[rel="manifest"], meta[name="apple-mobile-web-app-title"]';

/**
 * The `<head>` of a Customer's page (Design Note 4.7-T2, decision 9; shared in 5.9-T2): while the caller lives, the
 * robots meta is `noindex` and the Provider app's install tags (the web app manifest and the iOS app title) are out of
 * `<head>`, so "Add to Home Screen" saves this page, not the Provider app. When the caller is destroyed, the install
 * tags come back and the robots meta is removed, or set back to the value it had before.
 *
 * Call it in an injection context (a component's constructor).
 */
export function customerPageHead(): void {
  const meta = inject(Meta);
  const document = inject(DOCUMENT);

  const previousRobots = meta.getTag(ROBOTS_SELECTOR)?.content ?? null;
  meta.updateTag({ name: 'robots', content: 'noindex' });

  const installTags = [...document.head.querySelectorAll<HTMLElement>(INSTALL_TAGS_SELECTOR)];
  for (const tag of installTags) {
    tag.remove();
  }

  inject(DestroyRef).onDestroy(() => {
    if (previousRobots === null) {
      meta.removeTag(ROBOTS_SELECTOR);
    } else {
      meta.updateTag({ name: 'robots', content: previousRobots });
    }
    document.head.append(...installTags);
  });
}
