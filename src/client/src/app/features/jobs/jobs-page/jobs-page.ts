import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { ProvidersClient } from '../../../api/generated/api-client';
import { CurrentUserService } from '../../../auth/current-user.service';

/**
 * The Jobs tab, minimal P-03 first run (Design Note 1.5-T2): "Welcome, {business name}." and
 * "Start with your first Estimate.". The title "Jobs" is in the shell's screen header (1.6-T2). The full screen comes
 * with Epic 4.
 */
@Component({
  selector: 'app-jobs-page',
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

  /**
   * The greeting, or null while loading (nothing is shown, UX-DR37). Without a business name (Skip for now), or when
   * `/api/me` or the profile fails, it is "Welcome." with no error: the greeting is not critical.
   */
  protected readonly greeting = computed<string | null>(() => {
    if (!this.currentUser.loaded()) {
      return null;
    }
    if (!this.currentUser.user()?.providerId) {
      return 'Welcome.';
    }
    if (this.profile.isLoading()) {
      return null;
    }
    const name = this.profile.hasValue() ? this.profile.value().businessName?.trim() : undefined;
    return name ? `Welcome, ${name}.` : 'Welcome.';
  });
}
