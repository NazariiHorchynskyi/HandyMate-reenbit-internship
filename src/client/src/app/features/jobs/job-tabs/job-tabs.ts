import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  output,
  viewChildren,
} from '@angular/core';
import { JOB_TABS, JobTab } from '../job-groups';

/**
 * The tabs of the Jobs screen: **Active**, **Completed** and **Canceled** (layouts/jobs-list/, Design Note 3.7-T2).
 * Underlined, equal in width, at least 48 px high; a `tablist` whose selected tab has `aria-selected` and is the only
 * tab stop, with ← → Home End moving between the tabs. When the band is 18em wide or less (text at 125% or more on a 360 px phone) they stack in a column (a container query in `em`).
 * Sticks under the header while the list scrolls.
 *
 * `panelId` is the id of the element that holds the tab's list (`role="tabpanel"`); each tab has the id `job-tab-<tab>`
 * for that panel's `aria-labelledby`.
 */
@Component({
  selector: 'app-job-tabs',
  templateUrl: './job-tabs.html',
  styleUrl: './job-tabs.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class JobTabs {
  readonly selected = input.required<JobTab>();
  readonly panelId = input('jobs-panel');
  /** A tab was chosen (tapped, or reached with the arrow keys). */
  readonly changed = output<JobTab>();

  protected readonly tabs = JOB_TABS;
  private readonly buttons = viewChildren<ElementRef<HTMLButtonElement>>('tab');

  protected onKeydown(event: KeyboardEvent, index: number): void {
    // Alt+← is the browser's Back, Ctrl/Meta/Shift+key belong to the browser or the system.
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
      return;
    }
    const last = this.tabs.length - 1;
    const target = {
      ArrowRight: index === last ? 0 : index + 1,
      ArrowLeft: index === 0 ? last : index - 1,
      Home: 0,
      End: last,
    }[event.key];
    if (target === undefined) {
      return;
    }
    event.preventDefault();
    this.buttons()[target].nativeElement.focus();
    this.changed.emit(this.tabs[target].tab);
  }
}
