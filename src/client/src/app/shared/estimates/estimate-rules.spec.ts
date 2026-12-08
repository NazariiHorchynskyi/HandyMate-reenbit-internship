import { JobStatus } from '../../api/generated/api-client';
import { canAddEstimate } from './estimate-rules';

/*
 * When a Job takes a new Estimate (Design Note 4.5-T1, decision C2; Design Note 4.14-T1): an Active Job with no
 * Estimate. The Job screen passes `!!job.estimate`, Choose job the list item's `hasEstimate`. Epic 5 adds "and no
 * Invoice". The server refuses the same Jobs on create.
 */

describe('canAddEstimate', () => {
  it('is true for an Active Job with no Estimate', () => {
    expect(canAddEstimate(JobStatus.Active, false)).toBe(true);
  });

  it('is false for an Active Job that has an Estimate', () => {
    expect(canAddEstimate(JobStatus.Active, true)).toBe(false);
  });

  it('is false for a Canceled or a Completed Job with no Estimate', () => {
    expect(canAddEstimate(JobStatus.Canceled, false)).toBe(false);
    expect(canAddEstimate(JobStatus.Completed, false)).toBe(false);
  });

  it('is false for a Canceled or a Completed Job that has an Estimate', () => {
    expect(canAddEstimate(JobStatus.Canceled, true)).toBe(false);
    expect(canAddEstimate(JobStatus.Completed, true)).toBe(false);
  });

  it.todo('is false for an Active Job with an Invoice (Epic 5)');
});
