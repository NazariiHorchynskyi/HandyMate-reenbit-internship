import { ChangeDetectionStrategy, Component, output, viewChild } from '@angular/core';
import { FormFooter } from '../../../shared/ui/form-footer/form-footer';
import { Sheet } from '../../../shared/ui/sheet/sheet';

/**
 * The New job sheet (Design Note 3.1-T2c; layouts `layouts/new-job/`; Story 3.1): a bottom sheet "New job" with the
 * shared footer Cancel / Save. It opens over the live screen where **Add job** was tapped, with no route:
 * `ProviderShell` shows it (it is lazy-loaded through `provider-routes.ts`) and keeps its one history entry, so this
 * component knows nothing of the router or the layout. The shell talks to it through `closed`, `navigated` and
 * `requestClose()`.
 *
 * This is the sheet's shell: no parts yet, and Save does nothing. The parts of the form and Save come next.
 */
@Component({
  selector: 'app-new-job-page',
  imports: [FormFooter, Sheet],
  templateUrl: './new-job-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NewJobPage {
  /** The sheet is to go: Cancel, ✕, Esc or Discard. */
  readonly closed = output<void>();
  /** The Job is saved: the screen at this URL opens in place of the sheet's history entry. */
  readonly navigated = output<string>();

  private readonly footer = viewChild(FormFooter);

  /** What Back does (the shell calls it): the footer closes an unchanged form and asks first on a changed one. */
  requestClose(): void {
    this.footer()?.requestClose();
  }
}
