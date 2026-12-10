import { JobStatus } from '../../api/generated/api-client';
import { canAddEstimate } from './estimate-rules';

/*
 * When a Job takes a new Estimate (Design Note 4.5-T1, decision C2; Design Note 4.14-T1; Design Note 5.2-T2, decision
 * 7): an Active Job with no Estimate and no Invoice. The Job screen passes `!!job.estimate` and `!!job.invoice`,
 * Choose job the list item's `hasEstimate` and `false` (the Jobs list has no `hasInvoice` until 5.6). The server
 * refuses the same Jobs on create.
 */

describe('canAddEstimate', () => {
  it('is true for an Active Job with no Estimate', () => {
    expect(canAddEstimate(JobStatus.Active, false, false)).toBe(true);
  });

  it('is false for an Active Job that has an Estimate', () => {
    expect(canAddEstimate(JobStatus.Active, true, false)).toBe(false);
  });

  it('is false for a Canceled or a Completed Job with no Estimate', () => {
    expect(canAddEstimate(JobStatus.Canceled, false, false)).toBe(false);
    expect(canAddEstimate(JobStatus.Completed, false, false)).toBe(false);
  });

  it('is false for a Canceled or a Completed Job that has an Estimate', () => {
    expect(canAddEstimate(JobStatus.Canceled, true, false)).toBe(false);
    expect(canAddEstimate(JobStatus.Completed, true, false)).toBe(false);
  });

  it('is false for an Active Job with an Invoice', () => {
    expect(canAddEstimate(JobStatus.Active, false, true)).toBe(false);
    expect(canAddEstimate(JobStatus.Active, true, true)).toBe(false);
  });

  it('is false for a Canceled or a Completed Job with an Invoice', () => {
    expect(canAddEstimate(JobStatus.Canceled, false, true)).toBe(false);
    expect(canAddEstimate(JobStatus.Completed, false, true)).toBe(false);
  });
});
