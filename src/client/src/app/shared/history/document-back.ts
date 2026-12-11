import { ESTIMATES_LIST_URL } from '../estimates/estimate-urls';
import { ReturnTarget } from './return-target';

/** The worded back of a document screen and the tab the tab bar marks (`'more'`, or `null` for the URL's own). */
export interface DocumentBack {
  readonly back: { readonly label: string; readonly url: string; readonly stacked?: boolean };
  readonly activeTab: 'more' | null;
}

/**
 * The back of the Estimate and Invoice screens for the return target they were opened with (Design Note 5.5-T2,
 * decision 4; the Estimate screen's rule of 4.6-T2 and 4.13-T2): any target but the Job puts the worded back on a row
 * of its own (`stacked`), and a target under Estimates & Invoices makes the tab bar mark More, the list's tab.
 */
export function documentBackOf(origin: ReturnTarget, jobUrl: string): DocumentBack {
  return {
    back: {
      label: origin.label,
      url: origin.url,
      ...(origin.url === jobUrl ? {} : { stacked: true }),
    },
    activeTab: origin.url.startsWith(ESTIMATES_LIST_URL) ? 'more' : null,
  };
}
