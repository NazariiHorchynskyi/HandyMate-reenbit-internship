import { InjectionToken, Signal } from '@angular/core';

/** The look of a banner: its tint, icon and icon colour (UX-DR13). */
export type BannerVariant = 'info' | 'warning' | 'danger' | 'neutral';

/** How a banner is announced: `status` for a banner that is there when the page opens, `alert` for one caused by the user's last action. */
export type BannerAnnounce = 'status' | 'alert';

/** The action of an app-wide banner: a link that opens a screen, or a request the outlet runs. */
export type AppBannerAction =
  | { readonly label: string; readonly link: string; readonly run?: never }
  | { readonly label: string; readonly run: () => Promise<unknown>; readonly link?: never };

/** An app-wide banner, shown by `<app-banner-outlet>` while its condition lasts. */
export interface AppBanner {
  /** Unique per banner, such as 'email-unverified' or 'past-due'. */
  readonly id: string;
  readonly variant: BannerVariant;
  /** One plain sentence. */
  readonly message: string;
  /** Higher first. Banners with the same priority keep the order of their providers. */
  readonly priority: number;
  readonly action?: AppBannerAction;
}

/**
 * The app-wide banner sources. A feature adds one with a multi provider: a signal (usually a `computed`)
 * that returns its banner while the condition lasts and `null` otherwise. Nothing shows or hides a banner by hand.
 *
 * ```ts
 * { provide: APP_BANNER_SOURCES, multi: true, useFactory: () => computed(() => (unverified() ? banner : null)) }
 * ```
 *
 * Where to provide it: a banner that depends on the signed-in user goes into the `providers` of `ProviderShell`,
 * next to the service it reads (see `EMAIL_UNVERIFIED_BANNER_SOURCE`), so its state is destroyed with the shell on Sign out.
 * A multi provider in a component replaces the sources of the injectors above it instead of adding to them,
 * so every source of that shell is listed in that one `providers` array.
 */
export const APP_BANNER_SOURCES = new InjectionToken<readonly Signal<AppBanner | null>[]>(
  'APP_BANNER_SOURCES',
);
