import { ReturnTarget } from './return-target';

/** The worded back of a document screen and the tab the tab bar marks (`'more'`, or `null` for the URL's own). */
export interface DocumentBack {
  readonly back: { readonly label: string; readonly url: string; readonly stacked?: boolean };
  readonly activeTab: 'more' | null;
}

/**
 * The back of the Estimate and Invoice screens for the return target they were opened with (Design Note 5.5-T2,
 * decision 4). A stub until the build: an empty back and no tab.
 */
export function documentBackOf(origin: ReturnTarget, jobUrl: string): DocumentBack {
  void origin;
  void jobUrl;
  return { back: { label: '', url: '' }, activeTab: null };
}
