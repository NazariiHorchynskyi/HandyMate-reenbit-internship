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

/**
 * "Work" (Estimates & Invoices, 4.13; My Items, 2.4), then "Settings" (Company profile, 1.7; Tax and time zone, 1.8;
 * Account), UX-DR8.
 */
export const MORE_SECTIONS: readonly MoreSection[] = [
  {
    heading: 'Work',
    rows: [
      { label: 'Estimates & Invoices', path: '/more/estimates-and-invoices' },
      { label: 'My Items', path: '/more/my-items' },
    ],
  },
  {
    heading: 'Settings',
    rows: [
      { label: 'Company profile', path: '/more/company-profile' },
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
