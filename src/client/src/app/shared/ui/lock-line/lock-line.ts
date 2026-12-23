import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Icon } from '../icon/icon';

/**
 * A grey line with a lock in front, for something that only the Provider sees or that can't be changed (DESIGN.md "Lock
 * line", BUG-064): `<app-lock-line>Only you see the profit.</app-lock-line>`. Every lock line looks the same; the screen
 * sets only the outer margin, on the element. The lock is hidden from screen readers: the words carry the meaning.
 */
@Component({
  selector: 'app-lock-line',
  imports: [Icon],
  template: `
    <p class="line">
      <app-icon name="lock" /><span class="words"><ng-content /></span>
    </p>
  `,
  styleUrl: './lock-line.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LockLine {}
