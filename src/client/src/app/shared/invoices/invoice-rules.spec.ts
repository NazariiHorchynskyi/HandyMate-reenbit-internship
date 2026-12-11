import { JobStatus } from '../../api/generated/api-client';
import { canAddInvoice } from './invoice-rules';

/*
 * When a Job takes a new Invoice from the Job screen (Design Note 5.2-T2, decision 7): an Active Job with no Estimate
 * and no Invoice. The Job screen and the new Invoice form pass `!!job.estimate` and `!!job.invoice`. The server
 * refuses the same Jobs on create (5.2-T1).
 */

describe('canAddInvoice', () => {
  it('is true for an Active Job with no Estimate and no Invoice', () => {
    expect(canAddInvoice(JobStatus.Active, false, false)).toBe(true);
  });

  it('is false for an Active Job that has an Estimate', () => {
    expect(canAddInvoice(JobStatus.Active, true, false)).toBe(false);
  });

  it('is false for an Active Job that has an Invoice', () => {
    expect(canAddInvoice(JobStatus.Active, false, true)).toBe(false);
    expect(canAddInvoice(JobStatus.Active, true, true)).toBe(false);
  });

  it('is false for a Canceled or a Completed Job with no Estimate and no Invoice', () => {
    expect(canAddInvoice(JobStatus.Canceled, false, false)).toBe(false);
    expect(canAddInvoice(JobStatus.Completed, false, false)).toBe(false);
  });
});
