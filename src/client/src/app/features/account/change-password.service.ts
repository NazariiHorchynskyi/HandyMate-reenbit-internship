import { Injectable, inject, signal } from '@angular/core';
import { AuthService } from '../../auth/auth.service';
import { ChangePasswordError, toChangePasswordError } from './change-password-errors';

export type ChangePasswordResult =
  { readonly kind: 'changed' } | { readonly kind: 'busy' } | ChangePasswordError;

/**
 * The call of the Change password form (Story 1.9). Only one runs at a time; a call made meanwhile answers `busy` and
 * sends nothing. On success `AuthService` stores the new session: this device stays signed in. Nothing here logs or
 * keeps a password. Provided by the form.
 */
@Injectable()
export class ChangePasswordService {
  private readonly auth = inject(AuthService);

  private readonly sending = signal(false);

  /** True while the change is on its way. */
  readonly submitting = this.sending.asReadonly();

  /** Changes the password; a failure is returned as field texts or a form message (`toChangePasswordError`). */
  async change(currentPassword: string, newPassword: string): Promise<ChangePasswordResult> {
    if (this.sending()) {
      return { kind: 'busy' };
    }

    this.sending.set(true);
    try {
      await this.auth.changePassword(currentPassword, newPassword);
      return { kind: 'changed' };
    } catch (error) {
      return toChangePasswordError(error);
    } finally {
      this.sending.set(false);
    }
  }
}
