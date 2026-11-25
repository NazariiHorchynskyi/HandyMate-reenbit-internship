import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../../../shared/ui/icon/icon';

export interface MoreRow {
  readonly label: string;
  readonly path: string;
}

export interface MoreSection {
  readonly heading: string;
  readonly rows: readonly MoreRow[];
}

/** Company profile (1.7) and Tax and time zone (1.8) add their rows to "Settings", above Account. */
export const MORE_SECTIONS: readonly MoreSection[] = [
  {
    heading: 'Settings',
    rows: [
      { label: 'Company profile', path: '/more/company-profile' },
      { label: 'My Items', path: '/more/my-items' },
      { label: 'Tax and time zone', path: '/more/tax-and-time-zone' },
      { label: 'Account', path: '/more/account' },
    ],
  },
];

/** P-17 More. The title is in the shell's screen header. */
@Component({
  selector: 'app-more-page',
  imports: [Icon, RouterLink],
  templateUrl: './more-page.html',
  styleUrl: './more-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MorePage {
  readonly sections = input<readonly MoreSection[]>(MORE_SECTIONS);
}
