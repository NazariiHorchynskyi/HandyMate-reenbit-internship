import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  input,
  output,
  viewChild,
} from '@angular/core';
import { Icon } from '../../ui/icon/icon';
import { Spinner } from '../../ui/spinner/spinner';
import { StickyActionBar } from '../../ui/sticky-action-bar/sticky-action-bar';

/** Which footer shows: by the link alone. */
type FooterKind = 'generate' | 'copy';

/**
 * The link footer of the Estimate and Invoice screens (Design Notes 4.6-T2 build, decisions 2–4 and 6, and 5.3-T2,
 * decisions 1 and 4, option D1; layouts `layouts/estimate-screen/`, `layouts/invoice-screen/`), inside the shared
 * sticky action bar, above the tab bar:
 * - no link (never made or expired) → **Generate link**, `aria-disabled` and busy while `generating`, when a tap does
 *   nothing;
 * - a link → "The link works until MM/DD/YYYY." and **Copy link** (after a refused copy the page shows the link in a
 *   read-only field under the sheet, not here, so the bar stays short at 200% text).
 *
 * It knows no status: each screen shows it only while the document can be shared (a Pending Estimate through
 * `EstimateFooter`, which also has Revise; a Pending Invoice). The page places it as the last child of its column, so
 * the bar sits at the bottom of a short screen.
 */
@Component({
  selector: 'app-document-footer',
  imports: [Icon, Spinner, StickyActionBar],
  template: `
    @switch (kind()) {
      @case ('generate') {
        <app-sticky-action-bar>
          <!-- Inactive while it runs: still in the Tab order, and a tap does nothing. -->
          <button
            class="primary"
            type="button"
            [attr.aria-disabled]="generating() ? 'true' : null"
            [attr.aria-busy]="generating() ? 'true' : null"
            (click)="generate()"
          >
            @if (generating()) {
              <app-spinner />
            }
            Generate link
          </button>
        </app-sticky-action-bar>
      }
      @case ('copy') {
        <app-sticky-action-bar>
          <div class="link">
            @if (worksUntilText(); as line) {
              <p class="works-until">
                <app-icon class="works-until-icon" name="link" />
                <span>{{ line }}</span>
              </p>
            }
            <button #copyButton class="primary" type="button" (click)="copyRequested.emit()">
              <app-icon name="copy" />
              Copy link
            </button>
          </div>
        </app-sticky-action-bar>
      }
    }
  `,
  styleUrl: './document-footer.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocumentFooter {
  /** The full link while it works; `null` when there is none or it expired. */
  readonly link = input<string | null>(null);
  /** "MM/DD/YYYY" of `linkExpiresAt` in the Provider's time zone. */
  readonly worksUntil = input<string | null>(null);
  /** Generate link was tapped and is running. */
  readonly generating = input(false);

  readonly generateRequested = output<void>();
  readonly copyRequested = output<void>();

  private readonly copyButton = viewChild<ElementRef<HTMLButtonElement>>('copyButton');

  protected readonly kind = computed<FooterKind>(() => (this.link() ? 'copy' : 'generate'));

  protected readonly worksUntilText = computed(() => {
    const date = this.worksUntil();
    return date ? `The link works until ${date}.` : '';
  });

  /** **Generate link**: nothing while it runs. */
  protected generate(): void {
    if (!this.generating()) {
      this.generateRequested.emit();
    }
  }

  /** Moves the focus to **Copy link** (after Generate link replaced the tapped button). */
  focusCopy(): void {
    this.copyButton()?.nativeElement.focus();
  }
}
