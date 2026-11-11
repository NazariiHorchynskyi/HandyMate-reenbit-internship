import {
  ChangeDetectionStrategy,
  Component,
  ErrorHandler,
  computed,
  inject,
  signal,
} from '@angular/core';
import { APP_BANNER_SOURCES, AppBanner } from './app-banner';
import { Banner } from './banner';

/**
 * The app-wide banners (email not verified, past due, Read-only…), stacked, highest priority first.
 * Each comes from a source in `APP_BANNER_SOURCES` and is shown while its source returns it.
 * A `run` action makes its banner busy until the promise settles; a rejection goes to the `ErrorHandler`,
 * and what the user sees after it belongs to the feature that owns the source.
 */
@Component({
  selector: 'app-banner-outlet',
  imports: [Banner],
  template: `
    @for (banner of banners(); track banner.id) {
      <app-banner
        [variant]="banner.variant"
        [actionLabel]="banner.action?.label"
        [actionLink]="linkOf(banner)"
        [busy]="busyIds().has(banner.id)"
        (action)="run(banner)"
        >{{ banner.message }}</app-banner
      >
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--spacing-2);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BannerOutlet {
  private readonly sources = inject(APP_BANNER_SOURCES, { optional: true }) ?? [];
  private readonly errorHandler = inject(ErrorHandler);

  /** The banners whose condition holds now, highest priority first; equal priorities keep the provider order. */
  protected readonly banners = computed(() =>
    this.sources
      .map((source) => source())
      .filter((banner): banner is AppBanner => banner !== null)
      .sort((a, b) => b.priority - a.priority),
  );

  /** The ids of the banners whose `run` has not settled yet. */
  protected readonly busyIds = signal<ReadonlySet<string>>(new Set());

  protected linkOf(banner: AppBanner): string | undefined {
    return banner.action?.link;
  }

  protected async run(banner: AppBanner): Promise<void> {
    const action = banner.action;
    if (!action?.run || this.busyIds().has(banner.id)) {
      return;
    }
    this.busyIds.update((ids) => new Set(ids).add(banner.id));
    try {
      await action.run();
    } catch (error) {
      this.errorHandler.handleError(error);
    } finally {
      this.busyIds.update((ids) => {
        const next = new Set(ids);
        next.delete(banner.id);
        return next;
      });
    }
  }
}
