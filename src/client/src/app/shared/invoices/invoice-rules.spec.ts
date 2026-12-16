import { EstimateStatus, JobStatus } from '../../api/generated/api-client';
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

// Design Note 5.7/5.8-T2, decision 4: the Job screen also passes the Estimate's status, and an Active Job whose
// Estimate is Approved and whose Invoice was deleted takes its Invoice again (from the Estimate, not the empty form).
describe('canAddInvoice with the Estimate status', () => {
  it('is true for an Active Job with an Approved Estimate and no Invoice', () => {
    expect(canAddInvoice(JobStatus.Active, true, false, EstimateStatus.Approved)).toBe(true);
  });

  it('is false for an Active Job whose Estimate is a Draft, Not approved or Canceled', () => {
    for (const status of [
      EstimateStatus.Draft,
      EstimateStatus.NotApproved,
      EstimateStatus.Canceled,
    ]) {
      expect(canAddInvoice(JobStatus.Active, true, false, status), status).toBe(false);
    }
  });

  it('is false with an Approved Estimate when the Job has an Invoice, or is Canceled or Completed', () => {
    expect(canAddInvoice(JobStatus.Active, true, true, EstimateStatus.Approved)).toBe(false);
    expect(canAddInvoice(JobStatus.Canceled, true, false, EstimateStatus.Approved)).toBe(false);
    expect(canAddInvoice(JobStatus.Completed, true, false, EstimateStatus.Approved)).toBe(false);
  });

  it('is false for a Job with an Estimate and no Invoice when the status is left out, as Choose job and Add invoice of the Invoices list pass it (Design Note 5.6-T1)', () => {
    expect(canAddInvoice(JobStatus.Active, true, false)).toBe(false);
  });

  it('with no Estimate stays as before: true for an Active Job with no Invoice', () => {
    expect(canAddInvoice(JobStatus.Active, false, false, undefined)).toBe(true);
  });
});
