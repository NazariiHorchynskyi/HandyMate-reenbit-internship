import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  viewChild,
} from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { map } from 'rxjs';
import { Icon, IconName } from '../../../shared/ui/icon/icon';
import {
  ScreenContent,
  ScreenLoadState,
  ScreenSkeleton,
  ScreenState,
  screenStateOf,
} from '../../../shared/ui/screen-state/screen-state';
import { Skeleton } from '../../../shared/ui/skeleton/skeleton';
import { injectUrlSearch } from '../../../shared/url-search/url-search';
import { JobTab, groupJobs, matchJobs, tabOf } from '../job-groups';
import { JobRow } from '../job-row/job-row';
import { JobTabs } from '../job-tabs/job-tabs';
import { JobService } from '../job.service';

/** The empty state of each tab when it has no Job at all (layouts/jobs-list/jobs_empty_*_360.png). */
const EMPTY_TEXTS: Readonly<Record<JobTab, { title: string; text: string }>> = {
  active: { title: 'No active jobs yet.', text: 'Tap Add job to create one.' },
  completed: { title: 'No completed jobs yet.', text: 'Paid jobs show up here.' },
  canceled: { title: 'No canceled jobs yet.', text: '' },
};

/**
 * The Jobs tab (Design Note 3.7-T2): the tabs **Active**, **Completed** and **Canceled**, the search, and the Jobs of
 * the open tab as rows. Active is grouped by the next Visit (Today, Tomorrow, Later this week, Next week, Upcoming) with
 * **Not paid** at the end; Completed and Canceled are sorted by payment or cancel date, newest first (`groupJobs`).
 * A row opens the Job screen at `/jobs/{id}`. The title "Jobs" is in the shell's screen header.
 *
 * The list is loaded on every visit (`JobService.list`, with the server's `today`) and grouped and searched in the
 * browser. Tab and search live in the URL as `?tab=` and `?q=`, so ← Back from a Job brings the screen back as it was;
 * the rows follow each key at once and the URL follows 300 ms later (`injectUrlSearch`). The search keeps its text
 * across the tabs and looks in the open tab only. The tab bar's **Jobs** opens `/jobs`: Active, no search.
 */
@Component({
  selector: 'app-jobs-page',
  imports: [Icon, JobRow, JobTabs, ScreenContent, ScreenSkeleton, ScreenState, Skeleton],
  templateUrl: './jobs-page.html',
  styleUrl: './jobs-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class JobsPage {
  private readonly service = inject(JobService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly searchField = viewChild<ElementRef<HTMLInputElement>>('searchField');

  protected readonly skeletonCards = [1, 2, 3];

  protected readonly jobs = rxResource({ stream: () => this.service.list() });

  /** The open tab: `?tab=`, Active when there is none. */
  protected readonly tab = toSignal(
    this.route.queryParamMap.pipe(map((params) => tabOf(params.get('tab')))),
    { initialValue: tabOf(this.route.snapshot.queryParamMap.get('tab')) },
  );

  /** The search text, kept in the URL as `?q=` (the shared helper has the timing). */
  private readonly urlSearch = injectUrlSearch();
  protected readonly text = this.urlSearch.text;
  protected readonly search = this.urlSearch.search;

  /** The bands of the open tab for the search text; the server's date, never the phone's, decides the groups. */
  protected readonly groups = computed(() => {
    const list = this.jobs.value();
    return list ? groupJobs(matchJobs(list.items, this.text()), this.tab(), list.today) : [];
  });

  protected readonly state = computed<ScreenLoadState>(() =>
    screenStateOf(this.jobs, () => this.groups().length === 0),
  );

  /**
   * The empty state: no match for the search, else the tab's own words. A search with no match is one line in straight
   * quotes, with no icon (the search field has one) and no hint (EXPERIENCE.md, Search with no match).
   */
  protected readonly empty = computed<{ icon?: IconName; title: string; text: string }>(() => {
    const search = this.search();
    return search
      ? { title: `No jobs found for '${search}'.`, text: '' }
      : { icon: 'jobs', ...EMPTY_TEXTS[this.tab()] };
  });

  protected onInput(event: Event): void {
    this.urlSearch.type((event.target as HTMLInputElement).value);
  }

  protected clearSearch(): void {
    this.urlSearch.type('');
    this.searchField()?.nativeElement.focus();
  }

  /** A row is tapped: a text still waiting for the URL goes into the current entry now, so ← Back finds it. */
  protected writePendingSearch(): void {
    this.urlSearch.writePending();
  }

  /** A tab is chosen: `tab` and the search go into the URL together, replacing the entry (Active has no `tab`). */
  protected selectTab(tab: JobTab): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { ...this.urlSearch.take(), tab: tab === 'active' ? null : tab },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  protected reload(): void {
    this.jobs.reload();
  }
}
