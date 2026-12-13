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
import { CompanyProfileForm } from '../company-profile-form/company-profile-form';

/** How many cards the loading skeleton draws: name, phone, address, email and logo. */
const SKELETON_CARDS: readonly number[] = [0, 1, 2, 3, 4];

/**
 * P-21 Company profile (Design Note 1.7-T2): loads the profile and shows the form with it. The title and "‹ More" are in
 * the shell's screen header (the route `title`).
 *
 * The load is the shared screen states (as on Jobs): nothing for 300 ms, then a skeleton of five cards; "Couldn't
 * load" with Try again, which reads `/api/me` or the profile again, whichever failed. The form is created only with
 * the profile in hand. Reload on its conflict banner reads the profile again and the form rebuilds from the new one.
 */
@Component({
  selector: 'app-company-profile-page',
  imports: [CompanyProfileForm, ScreenContent, ScreenSkeleton, ScreenState, Skeleton],
  templateUrl: './company-profile-page.html',
  styleUrl: './company-profile-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CompanyProfilePage {
  private readonly currentUser = inject(CurrentUserService);
  private readonly providersClient = inject(ProvidersClient);

  protected readonly skeletonCards = SKELETON_CARDS;

  /** The Company profile, read once the shell knows the Provider id (`GET /api/me`). */
  protected readonly profile = rxResource({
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
