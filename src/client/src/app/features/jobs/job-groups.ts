import { JobListItemResponse, JobStatus } from '../../api/generated/api-client';
import { dayNumberOf, mondayWeekday } from '../../shared/formatting/date';
import { fold, phoneDigits } from '../../shared/formatting/fold';

/** The three tabs of the Jobs screen, by the Job status they show (Story 3.7). */
export type JobTab = 'active' | 'completed' | 'canceled';

/** The tabs in the order of the screen; the words are capitalised, as the statuses always are. */
export const JOB_TABS: readonly { readonly tab: JobTab; readonly label: string }[] = [
  { tab: 'active', label: 'Active' },
  { tab: 'completed', label: 'Completed' },
  { tab: 'canceled', label: 'Canceled' },
];

/** The tab of a `?tab=` value; the Active tab for no value or one that is not a tab. */
export function tabOf(value: string | null): JobTab {
  return JOB_TABS.find((entry) => entry.tab === value)?.tab ?? 'active';
}

const STATUS_OF_TAB: Readonly<Record<JobTab, JobStatus>> = {
  active: JobStatus.Active,
  completed: JobStatus.Completed,
  canceled: JobStatus.Canceled,
};

/** One band of the list: its heading (none on Completed and Canceled) and its Jobs in the order to show them. */
export interface JobGroup {
  readonly key: string;
  readonly title: string | undefined;
  readonly jobs: readonly JobListItemResponse[];
}

/** The Active groups in the order of the screen: the date groups, then the Jobs with every Visit past. */
const ACTIVE_GROUPS = [
  { key: 'today', title: 'Today' },
  { key: 'tomorrow', title: 'Tomorrow' },
  { key: 'later-this-week', title: 'Later this week' },
  { key: 'next-week', title: 'Next week' },
  { key: 'upcoming', title: 'Upcoming' },
  { key: 'visits-done', title: 'Visits done' },
] as const;

type ActiveGroupKey = (typeof ACTIVE_GROUPS)[number]['key'];

/**
 * The date group of a next Visit (Design Note 3.7-T2, data flow 3), counted from the server's `today`, never the phone's
 * date. `d` is the days from `today` to the Visit's day, and weeks start on Monday:
 * - `d <= 0`: Today (a Visit that began yesterday and has not ended is here too, with its own date);
 * - `d = 1`: Tomorrow;
 * - up to the coming Sunday: Later this week;
 * - the next Monday to Sunday: Next week;
 * - after that: Upcoming.
 *
 * On a Sunday, Tomorrow is a Monday of next week, so Next week starts on Tuesday.
 */
function dateGroupOf(date: string, today: string): ActiveGroupKey {
  const todayNumber = dayNumberOf(today);
  const d = dayNumberOf(date) - todayNumber;
  if (d <= 0) {
    return 'today';
  }
  if (d === 1) {
    return 'tomorrow';
  }
  const daysToSunday = 6 - mondayWeekday(todayNumber);
  if (d <= daysToSunday) {
    return 'later-this-week';
  }
  return d <= daysToSunday + 7 ? 'next-week' : 'upcoming';
}

/** Sorts by `compare`, keeping the server's order for Jobs that compare equal (`Array.sort` is stable). */
function sorted(
  jobs: readonly JobListItemResponse[],
  compare: (a: JobListItemResponse, b: JobListItemResponse) => number,
): JobListItemResponse[] {
  return [...jobs].sort(compare);
}

/** Descending order of two optional texts that sort as written (`2026-11-30`, `08:00:00`); none go last. */
function newestFirst(a: string | undefined, b: string | undefined): number {
  if (a === b) {
    return 0;
  }
  if (a === undefined) {
    return 1;
  }
  if (b === undefined) {
    return -1;
  }
  return a < b ? 1 : -1;
}

/** Ascending order of two texts that sort as written. */
function oldestFirst(a: string, b: string): number {
  return a === b ? 0 : a < b ? -1 : 1;
}

/**
 * The bands of the open tab (Design Note 3.7-T2, data flow 3); pure, with the server's `today` (`2026-11-30`).
 * Only the Jobs whose status belongs to the tab are shown, and a band with no Job is left out.
 *
 * - **Active:** by `nextVisit.date` into Today, Tomorrow, Later this week, Next week and Upcoming; inside a band by
 *   date, then start time, then the server's order. A Job with no `nextVisit` goes under **Visits done**, by `lastVisit`,
 *   most recent first (a Job with no Visit at all goes last).
 * - **Completed:** one band by `paidOn`, newest first. **Canceled:** one band by `canceledOn`, newest first.
 */
export function groupJobs(
  items: readonly JobListItemResponse[],
  tab: JobTab,
  today: string,
): JobGroup[] {
  const status = STATUS_OF_TAB[tab];
  const jobs = items.filter((job) => job.status === status);
  if (tab === 'completed') {
    const rows = sorted(jobs, (a, b) => newestFirst(a.paidOn, b.paidOn));
    return rows.length ? [{ key: tab, title: undefined, jobs: rows }] : [];
  }
  if (tab === 'canceled') {
    const rows = sorted(jobs, (a, b) => newestFirst(a.canceledOn, b.canceledOn));
    return rows.length ? [{ key: tab, title: undefined, jobs: rows }] : [];
  }

  const bands = new Map<ActiveGroupKey, JobListItemResponse[]>();
  for (const job of jobs) {
    const key = job.nextVisit ? dateGroupOf(job.nextVisit.date, today) : 'visits-done';
    bands.set(key, [...(bands.get(key) ?? []), job]);
  }
  return ACTIVE_GROUPS.flatMap(({ key, title }) => {
    const band = bands.get(key);
    if (!band) {
      return [];
    }
    const rows =
      key === 'visits-done'
        ? sorted(band, (a, b) => {
            const byDay = newestFirst(a.lastVisit?.date, b.lastVisit?.date);
            return byDay || newestFirst(a.lastVisit?.startTime, b.lastVisit?.startTime);
          })
        : sorted(
            band,
            (a, b) =>
              oldestFirst(a.nextVisit!.date, b.nextVisit!.date) ||
              oldestFirst(a.nextVisit!.startTime, b.nextVisit!.startTime),
          );
    return [{ key, title, jobs: rows }];
  });
}

/**
 * The Jobs that match the search text, in the server's order (Design Note 3.7-T2, data flow 3). Nothing is sent to the
 * server: the list is filtered in the browser, as for Customers.
 *
 * - The text is trimmed; an empty text keeps every Job.
 * - Description and Customer name: contain the text, ignoring case and accents.
 * - Phone: only for a text with a digit and no letter (`phoneDigits`); its digits are found anywhere in any of the
 *   Customer's phones, so "(555) 010" and "555-01" work and "Apt 2" never matches a phone.
 *
 * The address and the purpose are not searched.
 */
export function matchJobs(
  items: readonly JobListItemResponse[],
  text: string,
): JobListItemResponse[] {
  const search = fold(text.trim());
  if (!search) {
    return [...items];
  }
  const digits = phoneDigits(text);
  return items.filter(
    (job) =>
      fold(job.description).includes(search) ||
      fold(job.customerName).includes(search) ||
      (digits !== '' && job.customerPhones.some((phone) => phone.includes(digits))),
  );
}
