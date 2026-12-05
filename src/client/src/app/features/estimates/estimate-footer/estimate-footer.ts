import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { EstimateStatus } from '../../../api/generated/api-client';

/**
 * The footer of the Estimate screen by status and link (Design Note 4.6-T2 tests, decision 4; layouts
 * `layouts/estimate-screen/`), inside the shared sticky action bar, above the tab bar:
 * - Pending, no link (never made or expired) → **Generate link**, inactive while `generating`;
 * - Pending with a link → "The link works until MM/DD/YYYY." and **Copy link**; after a refused copy (`copyFailed`)
 *   the hint "Press and hold the link to copy it." and the whole link in a read-only field above them;
 * - Rejected → **Revise**; Approved and Canceled → nothing.
 *
 * Stub until the build: shows nothing, and the page doesn't use it yet. No test reads its inputs, so the build may
 * reshape them.
 */
@Component({
  selector: 'app-estimate-footer',
  template: '',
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
  /** The last Copy link was refused by the browser. */
  readonly copyFailed = input(false);

  readonly generateRequested = output<void>();
  readonly copyRequested = output<void>();
  readonly reviseRequested = output<void>();
}
