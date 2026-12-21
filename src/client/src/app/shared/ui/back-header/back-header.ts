import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../icon/icon';

/**
 * The header of a screen with a worded back control (Design Note 3.2-T2c, drawn in 3.2-T2a): "‹ New job" on the
 * first row, the title centred under it (BUG-036), a white bar with a bottom border. With `backLink` the back control
 * is a link to it (no screen uses it now: the Job screen uses the shell's worded back since 27 Nov); without it, a button that emits `back` (Choose customer, which has no
 * route). The chevron is hidden from screen readers, so the control's name is the word.
 *
 * The shell's own screen header (the shell's `ScreenHeader`) is another component and does not change.
 */
@Component({
  selector: 'app-back-header',
  imports: [Icon, RouterLink],
  template: `
    <header class="header">
      @if (backLink(); as link) {
        <a class="back" [routerLink]="link"><app-icon name="chevron-left" />{{ backLabel() }}</a>
      } @else {
        <button class="back" type="button" (click)="back.emit()">
          <app-icon name="chevron-left" />{{ backLabel() }}
        </button>
      }
      <h2 class="title" [attr.id]="headingId() ?? null">{{ heading() }}</h2>
    </header>
  `,
  styleUrl: './back-header.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BackHeader {
  /** The word of the back control: "New job", "Jobs". */
  readonly backLabel = input.required<string>();
  /** Where the back control goes; none makes it a button that emits `back`. */
  readonly backLink = input<string>();
  /** The title under the back control. */
  readonly heading = input.required<string>();
  /** The title's id, so a dialog can be labelled by it. */
  readonly headingId = input<string>();

  /** The back button was tapped (only without `backLink`). */
  readonly back = output<void>();
}
