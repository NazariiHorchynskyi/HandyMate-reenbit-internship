import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * The bar at the bottom of the screen for the screen's primary button (UX-DR9).
 * Below 1024 px it sticks to the bottom edge, with a top border and a shadow, and its content is capped
 * at the content width. From 1024 px up it is a plain block inside the page's card.
 * Place it last in a column that fills the viewport height, so it sits at the bottom when the content is short.
 */
@Component({
  selector: 'app-sticky-action-bar',
  template: `<div class="content"><ng-content /></div>`,
  styleUrl: './sticky-action-bar.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StickyActionBar {}
