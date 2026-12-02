import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/** The title of a failed load (layouts/jobs-list/jobs_error_360.png). */
export const LOAD_ERROR_TITLE = "Couldn't load.";

/** The grey line under the title. */
export const LOAD_ERROR_TEXT = 'Check your signal and try again.';

/**
 * A failed load as a centred message (Design Note 3.7-T2, decision C): a bold title, a grey line and an outlined
 * **Try again** button that emits `retry`. Announced to screen readers (`role="alert"`). Presentational and usable on
 * its own; `ScreenState` shows it through its `errorLook` input, and the focus handling of that state stays there.
 */
@Component({
  selector: 'app-load-error',
  template: `
    <div class="error" role="alert">
      <h2 class="title">{{ title() }}</h2>
      @if (text()) {
        <p class="text">{{ text() }}</p>
      }
    </div>
    <button class="retry" type="button" (click)="retry.emit()">Try again</button>
  `,
  styleUrl: './load-error.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoadError {
  /** The bold line. */
  readonly title = input(LOAD_ERROR_TITLE);
  /** The grey line under it; none when empty. */
  readonly text = input(LOAD_ERROR_TEXT);
  /** Try again was tapped. */
  readonly retry = output();
}
