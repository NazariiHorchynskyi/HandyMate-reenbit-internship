import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
} from '@angular/core';

/** The CSS variable on `<html>` that holds the height of the sticky bar, so the toast can sit above it. */
const ACTION_BAR_HEIGHT = '--action-bar-height';

/** The bar that wrote the variable last. Only that bar removes it: the old page can leave after the new one arrived. */
let lastWriter: symbol | null = null;

/**
 * The bar at the bottom of the screen for the screen's primary button (UX-DR9).
 * Below 1024 px it sticks to the bottom edge (inside the signed-in shell: just above the tab bar), with a top border
 * and a shadow, and its content is capped at the content width. From 1024 px up it is a plain block inside the
 * page's card.
 * Place it last in a column that fills the viewport height, so it sits at the bottom when the content is short.
 *
 * It publishes its height in `--action-bar-height` on `<html>` while it is sticky, and `0px` while it is not
 * (or when the browser has no `ResizeObserver`), and removes the variable when it is the last bar that wrote it.
 */
@Component({
  selector: 'app-sticky-action-bar',
  template: `<div class="content"><ng-content /></div>`,
  styleUrl: './sticky-action-bar.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StickyActionBar {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly id = Symbol('action-bar');
  private observer: ResizeObserver | undefined;

  constructor() {
    afterNextRender(() => {
      this.publish();
      if (typeof ResizeObserver !== 'undefined') {
        this.observer = new ResizeObserver(() => this.publish());
        this.observer.observe(this.host, { box: 'border-box' });
      }
    });

    inject(DestroyRef).onDestroy(() => {
      this.observer?.disconnect();
      if (lastWriter === this.id) {
        lastWriter = null;
        document.documentElement.style.removeProperty(ACTION_BAR_HEIGHT);
      }
    });
  }

  private publish(): void {
    const height =
      typeof ResizeObserver !== 'undefined' && getComputedStyle(this.host).position === 'sticky'
        ? this.host.offsetHeight
        : 0;
    lastWriter = this.id;
    document.documentElement.style.setProperty(ACTION_BAR_HEIGHT, `${height}px`);
  }
}
