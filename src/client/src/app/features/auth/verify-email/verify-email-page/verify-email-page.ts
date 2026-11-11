import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { errorMessageFor } from '../../../../api/error-messages';
import { ApiProblemDetailsCode } from '../../../../api/generated/api-client';
import { Banner } from '../../../../shared/ui/banner/banner';
import { Spinner } from '../../../../shared/ui/spinner/spinner';
import { StickyActionBar } from '../../../../shared/ui/sticky-action-bar/sticky-action-bar';
import { HOME_PATH, VerifyEmailService } from '../verify-email.service';

/** Where the page is: checking the link, done, the link does not work, or the check could not be made. */
type Phase = 'confirming' | 'confirmed' | 'invalid' | 'failed';

/**
 * P-01 "Verify email": opened by the link in the confirmation email. It confirms the email at once and shows the
 * result. Nothing here needs a signed-in user: the link may be opened on another device or browser than the sign-up.
 * There is no resend here: a new link is requested with the banner inside the app, which **Continue** leads to.
 */
@Component({
  selector: 'app-verify-email-page',
  imports: [Banner, RouterLink, Spinner, StickyActionBar],
  templateUrl: './verify-email-page.html',
  styleUrl: './verify-email-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VerifyEmailPage {
  private readonly service = inject(VerifyEmailService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly homePath = HOME_PATH;
  protected readonly phase = signal<Phase>('confirming');
  /** Why the check could not be made (phase `failed`). */
  protected readonly failureMessage = signal('');
  /** The text of `auth.confirmation_link_invalid`, shown when the link does not work. */
  protected readonly invalidMessage = errorMessageFor(
    ApiProblemDetailsCode.Auth_confirmation_link_invalid,
  );

  constructor() {
    void this.confirm();
  }

  /** Checks the link again after a failure that was not the link's fault. */
  protected retry(): void {
    void this.confirm();
  }

  private async confirm(): Promise<void> {
    const params = this.route.snapshot.queryParamMap;
    const userId = params.get('userId')?.trim() ?? '';
    const token = params.get('token') ?? '';
    // A link without its two values cannot work: no request, the same screen as a link the server refuses.
    if (userId === '' || token.trim() === '') {
      this.phase.set('invalid');
      return;
    }

    this.phase.set('confirming');
    const result = await this.service.confirm(userId, token);
    if (this.destroyRef.destroyed) {
      return;
    }
    if (result.kind === 'failed') {
      this.failureMessage.set(result.message);
    }
    this.phase.set(result.kind);
  }
}
