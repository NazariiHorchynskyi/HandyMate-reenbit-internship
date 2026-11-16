import { ChangeDetectionStrategy, Component, computed, input, linkedSignal } from '@angular/core';
import { ProviderProfileResponse } from '../../../api/generated/api-client';
import { formatPhone } from '../../../shared/formatting/phone';
import { initialsOf } from '../logo-image';

/**
 * "How it looks on your documents": the header of a Document from the saved Company profile (Design Note 1.7-T2,
 * decision 2.C): the logo, or the initials when there is none (or its link no longer opens), the bold name, then the
 * phones, the address and the email. Shown by the form only after the first save in the visit; it never shows typed,
 * unsaved values.
 *
 * The block scrolls into view with room for the toast and the bars under it: `scroll-margin-block-end` is
 * `--company-profile-end-space` (the form's bottom space) plus the bars.
 */
@Component({
  selector: 'app-document-preview',
  template: `
    <section class="preview" aria-labelledby="document-preview-title">
      <h2 id="document-preview-title" class="heading">How it looks on your documents</h2>
      <div class="header">
        <div class="logo" aria-hidden="true">
          @if (logoUrl(); as url) {
            <img class="logo-image" [src]="url" alt="" (error)="logoBroken.set(true)" />
          } @else {
            <span class="initials">{{ initials() }}</span>
          }
        </div>
        <div class="lines">
          <p class="name">{{ profile().businessName }}</p>
          @for (phone of phones(); track $index) {
            <p class="line">{{ phone }}</p>
          }
          @if (profile().address) {
            <p class="line">{{ profile().address }}</p>
          }
          @if (profile().email) {
            <p class="line">{{ profile().email }}</p>
          }
        </div>
      </div>
    </section>
  `,
  styleUrl: './document-preview.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocumentPreview {
  /** The saved profile. */
  readonly profile = input.required<ProviderProfileResponse>();

  /** The logo link did not open (it lasts 15 minutes): the initials show instead. A new link tries again. */
  protected readonly logoBroken = linkedSignal<string | undefined, boolean>({
    source: () => this.profile().logoUrl,
    computation: () => false,
  });

  protected readonly logoUrl = computed(() =>
    this.logoBroken() ? undefined : this.profile().logoUrl,
  );
  protected readonly initials = computed(() => initialsOf(this.profile().businessName));
  protected readonly phones = computed(() => this.profile().phones.map(formatPhone));
}
