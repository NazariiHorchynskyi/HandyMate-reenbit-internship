import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  viewChild,
} from '@angular/core';
import { EstimateStatus } from '../../../api/generated/api-client';
import { DocumentFooter } from '../../../shared/documents/document-footer/document-footer';
import { StickyActionBar } from '../../../shared/ui/sticky-action-bar/sticky-action-bar';

/** Which footer the Estimate shows. */
type FooterKind = 'link' | 'revise' | null;

/**
 * The footer of the Estimate screen by status (Design Notes 4.6-T2 build, decisions 2–4 and 6, and 5.3-T2, decision 4,
 * option D1; layouts `layouts/estimate-screen/`): a thin wrapper over the shared link footer that keeps Revise.
 * - Pending (Draft) → the shared `DocumentFooter`: **Generate link**, or "The link works until MM/DD/YYYY." and
 *   **Copy link**;
 * - Rejected (Not approved) → **Revise** in the sticky action bar, unless `canRevise` is false (the Job has an Invoice,
 *   Story 5.4), then nothing;
 * - Approved and Canceled → nothing.
 *
 * The page places it as the last child of its column, so the bar sits at the bottom of a short screen.
 */
@Component({
  selector: 'app-estimate-footer',
  imports: [DocumentFooter, StickyActionBar],
  template: `
    @switch (kind()) {
      @case ('link') {
        <app-document-footer
          [link]="link()"
          [worksUntil]="worksUntil()"
          [generating]="generating()"
          (generateRequested)="generateRequested.emit()"
          (copyRequested)="copyRequested.emit()"
        />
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
  /** False while the Job has an Invoice (Story 5.4, Design Note 5.4-T1): a Rejected Estimate then shows no Revise. */
  readonly canRevise = input(true);

  readonly generateRequested = output<void>();
  readonly copyRequested = output<void>();
  readonly reviseRequested = output<void>();

  private readonly linkFooter = viewChild(DocumentFooter);

  protected readonly kind = computed<FooterKind>(() => {
    switch (this.status()) {
      case EstimateStatus.Draft:
        return 'link';
      case EstimateStatus.NotApproved:
        return this.canRevise() ? 'revise' : null;
      default:
        return null;
    }
  });

  /** Moves the focus to **Copy link** (after Generate link replaced the tapped button). */
  focusCopy(): void {
    this.linkFooter()?.focusCopy();
  }
}
