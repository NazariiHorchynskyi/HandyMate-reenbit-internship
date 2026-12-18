import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * The line a search shows when it finds nothing (EXPERIENCE.md, Voice and Tone, "Search with no match"; Design Note
 * #444): one bold line in straight quotes, centred, with no icon (the search field has one). Every search screen
 * shows it through this component, so the line looks the same everywhere.
 *
 * - `text` is the whole line, built by the screen ("No jobs found for 'gutter'.").
 * - `hint` is an optional grey line under it, only for a line that says why some items are not in the list (Choose
 *   job); none by default.
 * - `headingLevel` is 2 in a page and 3 in a sheet, which has its own h2 title.
 * - It has no button: the screen's own create button, such as **Add customer**, is always at the bottom (BUG-029).
 *
 * A screen with a different look sets `--no-match-title-font-size`, `--no-match-title-font-weight` and
 * `--no-match-title-line-height` on the host. Choose customer does.
 *
 * ```html
 * <app-no-match [text]="`No one called '${search()}'.`" />
 * ```
 */
@Component({
  selector: 'app-no-match',
  template: `
    @if (headingLevel() === 3) {
      <h3 class="title">{{ text() }}</h3>
    } @else {
      <h2 class="title">{{ text() }}</h2>
    }
    @if (hint()) {
      <p class="hint">{{ hint() }}</p>
    }
  `,
  styleUrl: './no-match.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NoMatch {
  /** The line, with the searched words in straight quotes. */
  readonly text = input.required<string>();
  /** The grey line under it; none when empty. */
  readonly hint = input('');
  /** 2 in a page, 3 in a sheet. */
  readonly headingLevel = input<2 | 3>(2);
}
