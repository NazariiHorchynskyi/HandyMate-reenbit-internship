import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { ProvidersClient } from '../../../api/generated/api-client';
import { CurrentUserService } from '../../../auth/current-user.service';
import {
  ScreenContent,
  ScreenLoadState,
  ScreenSkeleton,
  ScreenState,
  screenStateOf,
} from '../../../shared/ui/screen-state/screen-state';
import { Skeleton } from '../../../shared/ui/skeleton/skeleton';

/**
 * The Jobs tab, minimal P-03 first run (Design Note 1.5-T2): "Welcome, {business name}." and
 * "Start with your first Estimate.". The title "Jobs" is in the shell's screen header (1.6-T2). The full screen comes
 * with Epic 4.
 *
 * The greeting is in the shared screen states (1.6-T1): nothing, then a two-line skeleton while `/api/me` and the
 * profile load; "Couldn't load" with Try again when either fails, and Try again reloads the one that failed. There is
 * no empty state: without a business name (Skip for now) the greeting is "Welcome.".
 */
@Component({
  selector: 'app-jobs-page',
  imports: [ScreenContent, ScreenSkeleton, ScreenState, Skeleton],
  templateUrl: './jobs-page.html',
  styleUrl: './jobs-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class JobsPage {
  private readonly currentUser = inject(CurrentUserService);
  private readonly providersClient = inject(ProvidersClient);

  /** The Company profile, read once the shell knows the Provider id (`GET /api/me`). */
  private readonly profile = rxResource({
    params: () => this.currentUser.user()?.providerId || undefined,
    stream: ({ params }) => this.providersClient.getProvider(params),
  });

  /** `GET /api/me` is read again after Try again (it keeps its old answer, so the page tracks the retry). */
  private readonly reloadingUser = signal(false);

  protected readonly state = computed<ScreenLoadState>(() => {
    if (this.reloadingUser() || !this.currentUser.loaded()) {
      return 'loading';
    }
    if (!this.currentUser.user()?.providerId) {
      return 'error';
    }
    return screenStateOf(this.profile);
  });

  /** Read only in the `content` state, when the profile is there. */
  protected readonly greeting = computed(() => {
    const name = this.profile.hasValue() ? this.profile.value().businessName?.trim() : undefined;
    return name ? `Welcome, ${name}.` : 'Welcome.';
  });

  /** Loads again what failed: `/api/me` (then the profile follows), or the profile. */
  protected retry(): void {
    if (this.currentUser.user()?.providerId) {
      this.profile.reload();
    } else {
      void this.reloadUser();
    }
  }

  private async reloadUser(): Promise<void> {
    this.reloadingUser.set(true);
    try {
      await this.currentUser.reload();
    } finally {
      this.reloadingUser.set(false);
    }
  }
}
