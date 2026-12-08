import { EstimateStatus, JobResponse, JobStatus } from '../../api/generated/api-client';
import { canAddEstimate } from './estimate-rules';

/*
 * When the Job screen offers Add estimate (Design Note 4.5-T1, decision C2): an Active Job with no Estimate. Epic 5
 * adds "and no Invoice". The server refuses the same Jobs on create.
 */

function job(overrides: Partial<JobResponse> = {}): JobResponse {
  return {
    id: 'job-1',
    status: JobStatus.Active,
    createdOn: '2026-11-18',
    canceledOn: undefined,
    paidOn: undefined,
    estimate: undefined,
    invoice: undefined,
    customer: {
      id: 'c-1',
      name: 'Maple Grove Townhomes',
      email: 'office@maplegrove.example.com',
      phone: undefined,
    },
    address: '418 Cedar Lane, Springfield, IL 62704',
    description: 'Spring cleanup',
    visits: [],
    version: 0,
    canBeDeleted: true,
    hasDraftDocuments: false,
    hasExpenses: false,
    ...overrides,
  };
}

const ESTIMATE = {
  id: 'e-1',
  number: 'E-0001',
  status: EstimateStatus.Draft,
  createdOn: '2026-11-20',
  total: 187.43,
  version: 0,
};

describe('canAddEstimate', () => {
  it('is true for an Active Job with no Estimate', () => {
    expect(canAddEstimate(job())).toBe(true);
  });

  it('is false for an Active Job that has an Estimate', () => {
    expect(canAddEstimate(job({ estimate: ESTIMATE }))).toBe(false);
  });

  it('is false for a Canceled or a Completed Job with no Estimate', () => {
    expect(canAddEstimate(job({ status: JobStatus.Canceled, canceledOn: '2026-11-24' }))).toBe(
      false,
    );
    expect(canAddEstimate(job({ status: JobStatus.Completed, paidOn: '2026-11-24' }))).toBe(false);
  });

  it('is false for a Canceled or a Completed Job that has an Estimate', () => {
    expect(canAddEstimate(job({ status: JobStatus.Canceled, estimate: ESTIMATE }))).toBe(false);
    expect(canAddEstimate(job({ status: JobStatus.Completed, estimate: ESTIMATE }))).toBe(false);
  });

  it.todo('is false for an Active Job with an Invoice (Epic 5)');
});
