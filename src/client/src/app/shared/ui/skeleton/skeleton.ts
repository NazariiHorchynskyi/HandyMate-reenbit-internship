import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * One block of a loading skeleton (UX-DR37): a sunken rounded shape with a slow shimmer, still when the user asks for
 * reduced motion. A page builds the shape of its content from these blocks inside `<ng-template appScreenSkeleton>`
 * and sets each block's `width` and `height` in its own styles (one text line by default). Decorative: the
 * `<app-screen-state>` around it hides the skeleton from screen readers and marks itself busy.
 */
@Component({
  selector: 'app-skeleton',
  template: '',
  styleUrl: './skeleton.scss',
  host: { 'aria-hidden': 'true' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Skeleton {}
