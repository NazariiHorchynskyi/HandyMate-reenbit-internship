import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  input,
  output,
  viewChild,
} from '@angular/core';
import { EstimateStatus } from '../../../api/generated/api-client';
import { Icon } from '../../../shared/ui/icon/icon';
import { Spinner } from '../../../shared/ui/spinner/spinner';
import { StickyActionBar } from '../../../shared/ui/sticky-action-bar/sticky-action-bar';

/** Which footer the Estimate shows. */
type FooterKind = 'generate' | 'copy' | 'revise' | null;

/** Makes the ids of each footer unique. */
let nextId = 1;

/**
 * The footer of the Estimate screen by status and link (Design Note 4.6-T2 build, decisions 2–4 and 6; layouts
 * `layouts/estimate-screen/`), inside the shared sticky action bar, above the tab bar:
 * - Pending, no link (never made or expired) → **Generate link**, `aria-disabled` and busy while `generating`, when a
 *   tap does nothing;
 * - Pending with a link → "The link works until MM/DD/YYYY." and **Copy link**; after a refused copy (`copyFailed`)
 *   the hint "Press and hold the link to copy it." and the whole link in a read-only field above them;
 * - Rejected → **Revise**; Approved and Canceled → nothing.
 *
 * The page places it as the last child of its column, so the bar sits at the bottom of a short screen.
 */
@Component({
  selector: 'app-estimate-footer',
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
            @if (copyFailed()) {
              <p class="hint" [id]="hintId">Press and hold the link to copy it.</p>
              <textarea
                #linkField
                class="field"
                readonly
                rows="2"
                aria-label="Link"
                [attr.aria-describedby]="hintId"
                [value]="link()"
                (focus)="selectAll()"
                (click)="selectAll()"
              ></textarea>
            }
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
      @case ('revise') {
        <app-sticky-action-bar>
          <button class="primary" type="button" (click)="reviseRequested.emit()">Revise</button>
        </app-sticky-action-bar>
      }
    }
  `,
  styleUrl: './estimate-footer.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EstimateFooter {
  readonly status = input.required<EstimateStatus>();
  /** The full link while it works; `null` when there is none or it expired. */
  readonly link = input<string | null>(null);
  /** "MM/DD/YYYY" of `linkExpiresAt` in the Provider's time zone. */
  readonly worksUntil = input<string | null>(null);
  /** Generate link was tapped and is running. */
  readonly generating = input(false);
  /** A Copy link was refused by the browser on this screen. */
  readonly copyFailed = input(false);

  readonly generateRequested = output<void>();
  readonly copyRequested = output<void>();
  readonly reviseRequested = output<void>();

  private readonly copyButton = viewChild<ElementRef<HTMLButtonElement>>('copyButton');
  private readonly linkField = viewChild<ElementRef<HTMLTextAreaElement>>('linkField');

  protected readonly hintId = `app-estimate-footer-hint-${nextId++}`;

  protected readonly kind = computed<FooterKind>(() => {
    switch (this.status()) {
      case EstimateStatus.Draft:
        return this.link() ? 'copy' : 'generate';
      case EstimateStatus.NotApproved:
        return 'revise';
      default:
        return null;
    }
  });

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

  /** Moves the focus to the read-only field with the link (after a refused copy), with the whole link selected. */
  focusLink(): void {
    this.linkField()?.nativeElement.focus();
    this.selectAll();
  }

  /**
   * The focus or a tap on the read-only field selects the whole link, ready for the phone's Copy (on a tap the caret
   * would otherwise undo the selection made on focus).
   */
  protected selectAll(): void {
    const field = this.linkField()?.nativeElement;
    field?.setSelectionRange(0, field.value.length);
  }
}
