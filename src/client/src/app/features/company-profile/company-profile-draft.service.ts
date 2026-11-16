import { Injectable } from '@angular/core';
import { CompanyProfileModel } from './company-profile-validators';

/** A logo change waiting for Save: a prepared file, or the removal of the saved logo. */
export type StagedLogo =
  { readonly kind: 'file'; readonly file: File } | { readonly kind: 'remove' };

/** What the Company profile form keeps when the user leaves it with unsaved changes. */
export interface CompanyProfileDraft {
  /** The `version` of the profile the draft was made on; the draft is only restored for the same one. */
  readonly version: number;
  /** The fields as typed. */
  readonly values: CompanyProfileModel;
  /** The staged logo (the prepared file, not the one chosen). */
  readonly logo: StagedLogo | null;
}

/**
 * Keeps the unsaved Company profile form while the user is on another screen, so ← Back does not lose what was typed
 * (Design Note 1.7-T2, decision 1.A). In memory only: a page reload loses it, and nothing goes to `localStorage`.
 *
 * Provided in `ProviderShell`, not in root: it dies with the shell, so the next user never sees it after Sign out.
 * Cleared by Save and by Reload on the form.
 */
@Injectable()
export class CompanyProfileDraftService {
  private draft: CompanyProfileDraft | null = null;

  /** Keeps the draft, replacing the last one. */
  save(draft: CompanyProfileDraft): void {
    this.draft = draft;
  }

  /**
   * The draft for a profile of this `version`. A draft made on another version is out of date and is dropped.
   * The draft stays until `save` replaces it or `clear` drops it.
   */
  restore(version: number): CompanyProfileDraft | null {
    if (this.draft !== null && this.draft.version !== version) {
      this.draft = null;
    }
    return this.draft;
  }

  clear(): void {
    this.draft = null;
  }
}
