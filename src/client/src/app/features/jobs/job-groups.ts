import { JobListItemResponse } from '../../api/generated/api-client';

/** The three tabs of the Jobs screen, by the Job status they show (Story 3.7). */
export type JobTab = 'active' | 'completed' | 'canceled';

/**
 * The tabs in the order of the screen, with their words.
 *
 * Stub for 3.7-T2 (tests); the next task builds it.
 */
export const JOB_TABS: readonly { readonly tab: JobTab; readonly label: string }[] = [];

/**
 * The tab of a `?tab=` value; the Active tab for no value or one that is not a tab.
 *
 * Stub for 3.7-T2 (tests); the next task builds it.
 */
export function tabOf(value: string | null): JobTab {
  throw new Error(`tabOf(${value}) is not built`);
}

/** One band of the list: its heading (none on Completed and Canceled) and its Jobs in the order to show them. */
export interface JobGroup {
  readonly key: string;
  readonly title: string | undefined;
  readonly jobs: readonly JobListItemResponse[];
}

/**
 * The bands of the open tab, counted from the server's `today` (`2026-11-30`); pure.
 *
 * Stub for 3.7-T2 (tests); the next task builds it.
 */
export function groupJobs(
  items: readonly JobListItemResponse[],
  tab: JobTab,
  today: string,
): JobGroup[] {
  throw new Error(`groupJobs(${items.length}, ${tab}, ${today}) is not built`);
}

/**
 * The Jobs that match the search text, in the server's order; pure.
 *
 * Stub for 3.7-T2 (tests); the next task builds it.
 */
export function matchJobs(
  items: readonly JobListItemResponse[],
  text: string,
): JobListItemResponse[] {
  throw new Error(`matchJobs(${items.length}, ${text}) is not built`);
}
