import { documentBackOf } from './document-back';

/*
 * The worded back of the Estimate and Invoice screens (Design Note 5.5-T2, decision 4): a return target other than the
 * Job stacks the back, and one under Estimates & Invoices marks More in the tab bar.
 */
describe('documentBackOf', () => {
  const JOB_URL = '/jobs/job-1';

  it('gives "‹ Job" on one row and no tab override when opened from the Job', () => {
    expect(documentBackOf({ label: 'Job', url: JOB_URL }, JOB_URL)).toEqual({
      back: { label: 'Job', url: JOB_URL },
      activeTab: null,
    });
  });

  it('stacks "‹ Invoices" and marks More when opened from the Invoices tab', () => {
    const url = '/more/estimates-and-invoices?q=duct&tab=invoices';

    expect(documentBackOf({ label: 'Invoices', url }, JOB_URL)).toEqual({
      back: { label: 'Invoices', url, stacked: true },
      activeTab: 'more',
    });
  });

  it('stacks "‹ Estimates" and marks More when opened from the Estimates tab', () => {
    const url = '/more/estimates-and-invoices';

    expect(documentBackOf({ label: 'Estimates', url }, JOB_URL)).toEqual({
      back: { label: 'Estimates', url, stacked: true },
      activeTab: 'more',
    });
  });

  it('stacks any other return target, with no tab override', () => {
    expect(documentBackOf({ label: 'Home', url: '/home' }, JOB_URL)).toEqual({
      back: { label: 'Home', url: '/home', stacked: true },
      activeTab: null,
    });
  });
});
