import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { firstValueFrom, map } from 'rxjs';
import { JobListResponse } from '../../../api/generated/api-client';
import { JOB_NOUN, counterText } from '../../../shared/customers/customer-search';
import { liveRefresh } from '../../../shared/realtime/live-refresh';
import { RealtimeService } from '../../../shared/realtime/realtime.service';
import { NoMatch } from '../../../shared/ui/no-match/no-match';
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
import { SearchField } from '../../../shared/ui/search-field/search-field';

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
 *
 * **Live updates** (Design Note live updates T3, decision 1): any `DocumentChanged` (a payment moves a Job to Completed,
 * a new Estimate or Invoice changes `hasEstimate` or `hasInvoice`), gathered for 300 ms (`liveRefresh`), and each
 * (re)connect re-read the list quietly once: no skeleton, the rows stay until the new ones come, and `?tab=`, `?q=` and
 * the scroll stay. An event during the first read or Try again waits for it, and a quiet answer that comes after the
 * list on screen changed is dropped. A failed quiet read leaves the rows and says nothing. With no connection the list works as before.
 */
@Component({
  selector: 'app-jobs-page',
  imports: [
    JobRow,
    JobTabs,
    NoMatch,
    ScreenContent,
    ScreenSkeleton,
    ScreenState,
    SearchField,
    Skeleton,
  ],
  templateUrl: './jobs-page.html',
  styleUrl: './jobs-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class JobsPage {
  private readonly service = inject(JobService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly realtime = inject(RealtimeService, { optional: true });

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

  /**
   * `empty` only when the tab has no Jobs and there is no search. A search with no match is `content`: the template
   * shows the shared no-match line (EXPERIENCE.md, Search with no match).
   */
  protected readonly state = computed<ScreenLoadState>(() =>
    screenStateOf(this.jobs, () => this.groups().length === 0 && !this.search()),
  );

  /** "8 jobs" in the open tab; while searching "2 jobs found". */
  protected readonly counter = computed(() =>
    counterText(
      this.groups().reduce((total, group) => total + group.jobs.length, 0),
      this.search() !== '',
      JOB_NOUN,
      JOB_NOUN,
    ),
  );

  /** The tab's own words for the empty state. */
  protected readonly empty = computed(() => EMPTY_TEXTS[this.tab()]);

  protected onSearch(value: string): void {
    this.urlSearch.type(value);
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

  constructor() {
    if (this.realtime) {
      liveRefresh({
        events: this.realtime.documentChanges$,
        catchUp: this.realtime.catchUp$,
        // An event during the first read or Try again waits for its answer, which may already hold the change.
        held: () => this.jobs.isLoading(),
        run: () => this.readQuietly(),
      });
    }
  }

  protected reload(): void {
    this.jobs.reload();
  }

  /**
   * The quiet read of a live update: `GET /api/jobs` beside the resource, whose rows are swapped in when it answers
   * (the resource's own `reload()` would turn a failure into the error state). A failure changes nothing, and so does an
   * answer that comes after the list on screen changed (Try again answered meanwhile, or is on its way): that one is newer.
   */
  private async readQuietly(): Promise<void> {
    const before = this.shown();
    try {
      const fresh = await firstValueFrom(this.service.list());
      if (!this.jobs.isLoading() && this.shown() === before) {
        this.jobs.set(fresh);
      }
    } catch {
      // The rows on the screen stay; the next event or reconnect reads again.
    }
  }

  /** The list on screen, or `undefined` while none is (loading, or the error state). */
  private shown(): JobListResponse | undefined {
    return this.jobs.hasValue() ? this.jobs.value() : undefined;
  }
}
