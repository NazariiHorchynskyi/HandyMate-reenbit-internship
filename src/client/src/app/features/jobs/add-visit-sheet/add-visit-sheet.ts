import { ChangeDetectionStrategy, Component, output } from '@angular/core';
import { Sheet } from '../../../shared/ui/sheet/sheet';
import { CreateVisitRequest } from '../../../api/generated/api-client';

/**
 * Placeholder for Story 3.3, which replaces it (keep the selector and the outputs): the Add visit sheet that the New
 * job form shows in place of itself. It adds nothing yet: it says the screen is coming and closes. The real sheet turns
 * the 12-hour time the Provider sees into the 24-hour `HH:mm:ss` of the request.
 *
 * - `done`: the Provider added a Visit, as the request takes it;
 * - `closed`: ✕, Esc or the scrim; the New job form comes back with every value kept.
 */
@Component({
  selector: 'app-add-visit-sheet',
  imports: [Sheet],
  template: `
    <app-sheet heading="Add visit" (closeRequested)="closed.emit()">
      <p class="text">Adding a visit is coming soon.</p>
    </app-sheet>
  `,
  styles: `
    :host {
      display: contents;
    }

    .text {
      margin: 0;
      color: var(--color-ink-secondary);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddVisitSheet {
  readonly done = output<CreateVisitRequest>();
  readonly closed = output<void>();
}
