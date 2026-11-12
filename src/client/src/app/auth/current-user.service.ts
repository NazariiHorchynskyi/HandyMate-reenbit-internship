import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { EmailConfirmationClient, MeClient, MeResponse } from '../api/generated/api-client';

/**
 * The signed-in user, as the server describes them (`GET /api/me`): the email and whether it is verified.
 *
 * Not `providedIn: 'root'`: `ProviderShell` provides it, so it lives and dies with the shell. It is loaded when the
 * shell starts, and after Sign out the next user gets a new shell and a new service, never the old user's state.
 */
@Injectable()
export class CurrentUserService {
  private readonly meClient = inject(MeClient);
  private readonly confirmationClient = inject(EmailConfirmationClient);

  private readonly current = signal<MeResponse | null>(null);

  /** The user, or `null` while it loads and when it could not be loaded. */
  readonly user = this.current.asReadonly();

  private readonly settled = signal(false);

  /** True once the first `GET /api/me` has answered or failed: tells "still loading" apart from "could not load". */
  readonly loaded = this.settled.asReadonly();

  /** `false` only when the server said so: no answer yet (or a failed one) is not "unverified". */
  readonly emailUnverified = computed(() => this.current()?.emailVerified === false);

  constructor() {
    void this.reload();
  }

  /**
   * Reads `GET /api/me`. A failure leaves the user as it was and is not thrown: without an answer nothing is
   * shown, and a `401` has already sent the user to sign-in (auth interceptor).
   */
  async reload(): Promise<void> {
    try {
      this.current.set(await firstValueFrom(this.meClient.getMe()));
    } catch {
      // No user, no banner. The next shell start asks again.
    } finally {
      this.settled.set(true);
    }
  }

  /**
   * Asks the server to send a new confirmation link (`POST /api/auth/resend-confirmation`, answered `202` also when
   * nothing is sent), then reads the user again. A failed request is thrown to the caller (the banner outlet hands it
   * to the `ErrorHandler`) and the user is not read again.
   */
  async resendConfirmation(): Promise<void> {
    await firstValueFrom(this.confirmationClient.resendConfirmation());
    await this.reload();
  }
}
