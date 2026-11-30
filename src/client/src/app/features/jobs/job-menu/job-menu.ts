import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { JobStatus } from '../../../api/generated/api-client';
import { Sheet } from '../../../shared/ui/sheet/sheet';

/**
 * The **…** menu of the Job screen (Design Note 3.5-T2b, decision 3; `layouts/job-status/job_active_menu_360.png`,
 * `job_canceled_menu_360.png`): a compact sheet titled with the Job description. Active: **Cancel job** and
 * **Back to job**; Canceled: **Move to Active** and **Back to job**. A Completed Job has no **…**, so the page never
 * opens it. **Back to job**, the scrim, Esc, ✕ and a swipe down emit `closed`; the page closes the menu. Built in
 * 3.5-T2c as `ItemMenu`: Cancel job is the danger button, Move to Active the primary one, Back to job the outlined one.
 *
 * Story 3.6 (Design Note 3.6-T2; `layouts/job-edit/job_menu_full_360.png`, `job_menu_no_delete_360.png`): an Active
 * Job also has **Edit** (primary) and **Delete job** (danger, only when `canBeDeleted`) above Cancel job; they emit
 * `editRequested` and `deleteRequested`. A Canceled Job has neither.
 */
@Component({
  selector: 'app-job-menu',
  imports: [Sheet],
  template: `
    <app-sheet [compact]="true" [heading]="description()" (closeRequested)="closed.emit()">
      <div class="actions">
        @if (status() === activeStatus) {
          <button class="edit" type="button" (click)="editRequested.emit()">Edit</button>
          @if (canBeDeleted()) {
            <button class="delete" type="button" (click)="deleteRequested.emit()">
              Delete job
            </button>
          }
          <button class="cancel" type="button" (click)="cancelRequested.emit()">Cancel job</button>
        } @else if (status() === canceledStatus) {
          <button class="move" type="button" (click)="moveToActiveRequested.emit()">
            Move to Active
          </button>
        }
        <button class="back" type="button" (click)="closed.emit()">Back to job</button>
      </div>
    </app-sheet>
  `,
  styleUrl: './job-menu.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class JobMenu {
  readonly description = input.required<string>();
  readonly status = input.required<JobStatus>();
  /** Delete job shows: the server allows the delete now (`JobResponse.canBeDeleted`). Only an Active Job has it. */
  readonly canBeDeleted = input(false);
  readonly editRequested = output<void>();
  readonly deleteRequested = output<void>();
  readonly cancelRequested = output<void>();
  readonly moveToActiveRequested = output<void>();
  readonly closed = output<void>();

  protected readonly activeStatus = JobStatus.Active;
  protected readonly canceledStatus = JobStatus.Canceled;
}
