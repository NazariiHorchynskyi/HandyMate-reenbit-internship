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

/** Empty for now: Company profile, Tax and time zone and Account (1.7–1.9) add their rows. */
export const MORE_SECTIONS: readonly MoreSection[] = [];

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
