import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ProviderProfileResponse, ProvidersClient } from '../../api/generated/api-client';
import { StagedLogo } from './company-profile-draft.service';
import { CompanyProfileError, SaveStep, toCompanyProfileError } from './company-profile-errors';

/** The cleaned values of the fields, as they are sent. An empty address or email is `undefined`: it clears the field. */
export interface ProfileFields {
  readonly businessName: string;
  readonly phones: readonly string[];
  readonly address: string | undefined;
  readonly email: string | undefined;
}

/** What Save has to send. */
export interface SaveRequest {
  /** The last profile the screen knows: its `id` is the Provider and its `version` goes with the profile `PUT`. */
  readonly profile: ProviderProfileResponse;
  /** The fields when one of them changed; `null` when none did, so the profile `PUT` is skipped. */
  readonly fields: ProfileFields | null;
  /** The staged logo change; `null` when there is none. */
  readonly logo: StagedLogo | null;
}

export type SaveResult =
  /** Everything staged is saved. `profile` is the last answer (the one sent in when nothing was sent). */
  | { readonly kind: 'saved'; readonly profile: ProviderProfileResponse; readonly sent: boolean }
  /**
   * A step failed. `profile` is the last profile the server confirmed: the one that came in, or the answer of the
   * profile step when only the logo step failed, so Try again resumes at the logo and the saved profile is not sent twice.
   */
  | {
      readonly kind: 'failed';
      readonly error: CompanyProfileError;
      readonly step: SaveStep;
      readonly profile: ProviderProfileResponse;
    }
  | { readonly kind: 'busy' };

/**
 * Saves the Company profile screen (Design Note 1.7-T2). Provided by the form, so there is one per visit.
 *
 * Save is up to two requests, in this order: `PUT /api/providers/{id}` with the profile's last `version` when a field
 * changed, then the staged logo (`PUT` or `DELETE …/logo`, which take no version). Every answer carries the new
 * `version`, and the result hands the last one back, so the next edit is never sent with a stale one (that would be a
 * `409` after the user's own upload).
 */
@Injectable()
export class CompanyProfileService {
  private readonly providersClient = inject(ProvidersClient);

  private readonly sending = signal(false);

  /** True while Save is on its way. Only one runs at a time. */
  readonly saving = this.sending.asReadonly();

  async save(request: SaveRequest): Promise<SaveResult> {
    if (this.sending()) {
      return { kind: 'busy' };
    }

    let profile = request.profile;
    if (request.fields === null && request.logo === null) {
      return { kind: 'saved', profile, sent: false };
    }

    this.sending.set(true);
    try {
      if (request.fields !== null) {
        try {
          profile = await firstValueFrom(
            this.providersClient.updateProvider(profile.id, {
              businessName: request.fields.businessName,
              phones: [...request.fields.phones],
              address: request.fields.address,
              email: request.fields.email,
              version: profile.version,
            }),
          );
        } catch (error) {
          const failure = failed(error, 'profile', profile);
          if (failure.error.kind !== 'conflict') {
            return failure;
          }
          // A lost response: the first try was saved but its answer never came, so the retry carries an old version.
          // When the latest profile is what was typed, there is nothing to resolve: it is saved (1.7-T3).
          const latest = await this.latestWhenSame(profile.id, request.fields);
          if (latest === null) {
            return failure;
          }
          profile = latest;
        }
      }

      if (request.logo !== null) {
        const logo = request.logo;
        try {
          profile = await firstValueFrom(
            logo.kind === 'file'
              ? this.providersClient.uploadProviderLogo(profile.id, {
                  data: logo.file,
                  fileName: logo.file.name,
                })
              : this.providersClient.removeProviderLogo(profile.id),
          );
        } catch (error) {
          return failed(error, 'logo', profile);
        }
      }

      return { kind: 'saved', profile, sent: true };
    } finally {
      this.sending.set(false);
    }
  }

  /**
   * After a `409`: reads the latest profile (`GET`) and returns it when its fields are the ones being saved, else
   * `null`. A failed read is also `null`: the conflict banner stays, and Reload tries the read again.
   */
  private async latestWhenSame(
    id: string,
    fields: ProfileFields,
  ): Promise<ProviderProfileResponse | null> {
    try {
      const latest = await firstValueFrom(this.providersClient.getProvider(id));
      return fieldsMatch(fields, latest) ? latest : null;
    } catch {
      return null;
    }
  }
}

/**
 * Whether the saved profile already has these values. Phones are the 10 digits the server keeps; an empty address or
 * email is the same as none; the email is compared trimmed.
 */
export function fieldsMatch(fields: ProfileFields, profile: ProviderProfileResponse): boolean {
  return (
    fields.businessName === (profile.businessName ?? '') &&
    fields.phones.length === profile.phones.length &&
    fields.phones.every((phone, index) => phone === profile.phones[index]) &&
    (fields.address ?? '') === (profile.address ?? '') &&
    (fields.email ?? '') === (profile.email ?? '').trim()
  );
}

function failed(
  error: unknown,
  step: SaveStep,
  profile: ProviderProfileResponse,
): Extract<SaveResult, { kind: 'failed' }> {
  return { kind: 'failed', error: toCompanyProfileError(error, step), step, profile };
}
