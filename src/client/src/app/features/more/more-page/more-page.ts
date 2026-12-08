import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon, IconName } from '../../../shared/ui/icon/icon';

export interface MoreRow {
  readonly label: string;
  readonly path: string;
  /** The blue line icon on the left of the row. */
  readonly icon: IconName;
}

export interface MoreSection {
  readonly heading: string;
  readonly rows: readonly MoreRow[];
}

/** The rows of More in two groups, Work and Settings (Story 1.6, Design Note 1.6-T2). */
export const MORE_SECTIONS: readonly MoreSection[] = [
  {
    heading: 'Work',
    rows: [
      // A screen that isn't delivered yet has no row: Estimates & Invoices (Story 4.13) goes here, first, with its route.
      { label: 'My Items', path: '/more/my-items', icon: 'tag' },
    ],
  },
  {
    heading: 'Settings',
    rows: [
      { label: 'Company profile', path: '/more/company-profile', icon: 'id-card' },
      { label: 'Tax & Time zone', path: '/more/tax-and-time-zone', icon: 'percent' },
      { label: 'Account', path: '/more/account', icon: 'user' },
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
