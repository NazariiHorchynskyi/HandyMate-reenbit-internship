import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  ProviderProfileResponse,
  ProvidersClient,
  UpdateTaxAndTimeZoneRequest,
} from '../../api/generated/api-client';
import { CurrentUserService } from '../../auth/current-user.service';
import { DefaultTimeZoneNoticeService } from '../../shared/time/default-time-zone-notice.service';
import {
  COULD_NOT_SAVE_MESSAGE,
  TaxAndTimeZoneError,
  toTaxAndTimeZoneError,
} from './tax-and-time-zone-errors';
import { TaxAndTimeZoneModel, cleanTaxName, isZeroRate, rateValue } from './tax-rules';

/** What P-23 keeps after Back: the typed values, the `version` they started from, and whether Eastern was a fallback. */
export interface TaxAndTimeZoneDraft {
  readonly values: TaxAndTimeZoneModel;
  readonly version: number;
  readonly defaulted: boolean;
}

export type TaxAndTimeZoneSaveResult =
  | { readonly kind: 'success'; readonly profile: ProviderProfileResponse }
  | { readonly kind: 'busy' }
  | TaxAndTimeZoneError;

/**
 * Saves P-23 and keeps its unsaved values while the user is signed in (Design Note 1.8-T3, section 5).
 *
 * Provided in `ProviderShell`, not in root, like `CurrentUserService`: the draft survives Back and other tabs, and is
 * destroyed with the shell on Sign out, so it never reaches the next user. A page reload loses it (memory only).
 */
@Injectable()
export class TaxAndTimeZoneService {
  private readonly providersClient = inject(ProvidersClient);
  private readonly currentUser = inject(CurrentUserService);
  private readonly timeZoneNotice = inject(DefaultTimeZoneNoticeService);

  private readonly sending = signal(false);
  private readonly kept = signal<TaxAndTimeZoneDraft | null>(null);

  /** True while the save is on its way. */
  readonly submitting = this.sending.asReadonly();

  /** The values typed on P-23 and not saved, or null. */
  readonly draft = this.kept.asReadonly();

  /** Keeps the unsaved values when the user leaves P-23. */
  keep(draft: TaxAndTimeZoneDraft): void {
    this.kept.set(draft);
  }

  /** Forgets the unsaved values: after a successful save and on Reload. */
  drop(): void {
    this.kept.set(null);
  }

  /**
   * Sends `PUT /api/providers/{id}/tax-and-time-zone`. Only one request is sent at a time. The rate is the number
   * parsed from the typed text; at 0% the name is left out (the server stores no name). A successful save drops the
   * draft and reads the current user again, so the new time zone reaches `CurrentUserService.timeZoneId` (the Visits'
   * "now"); a failure is returned as field, conflict or form errors.
   */
  async save(values: TaxAndTimeZoneModel, version: number): Promise<TaxAndTimeZoneSaveResult> {
    if (this.sending()) {
      return { kind: 'busy' };
    }

    const providerId = this.currentUser.user()?.providerId;
    if (!providerId) {
      // The page shows the form only after the profile loaded with this id, so this is not expected.
      return { kind: 'form', message: COULD_NOT_SAVE_MESSAGE, canRetry: true };
    }

    this.sending.set(true);
    try {
      const profile = await firstValueFrom(
        this.providersClient.updateTaxAndTimeZone(providerId, toRequest(values, version)),
      );
      this.drop();
      // The Provider has chosen a zone, so Home no longer says that Eastern was set by default.
      this.timeZoneNotice.clear();
      // Not awaited: the save is done, and a failed read keeps the old user (it never throws).
      void this.currentUser.reload();
      return { kind: 'success', profile };
    } catch (error) {
      return toTaxAndTimeZoneError(error);
    } finally {
      this.sending.set(false);
    }
  }
}

/**
 * The request body. The name is sent with its ends trimmed and otherwise as typed (the server turns a curly
 * apostrophe into `'`); at 0% it is left out, which the server reads as no name. The rate is left out only when there
 * is none, which the client rules stop before Save.
 */
export function toRequest(
  values: TaxAndTimeZoneModel,
  version: number,
): UpdateTaxAndTimeZoneRequest {
  const rate = rateValue(values.taxRate);
  const name = values.taxName.trim();
  return {
    taxName: isZeroRate(values.taxRate) || cleanTaxName(name) === '' ? undefined : name,
    taxRate: rate ?? undefined,
    timeZoneId: values.timeZoneId,
    version,
  };
}
