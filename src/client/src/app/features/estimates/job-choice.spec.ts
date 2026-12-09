import { JobStatus } from '../../api/generated/api-client';
import { jobListItem, jobListVisit } from '../jobs/jobs.testing';
import { estimateJob } from './estimates.testing';
import { jobChoiceFromJob, jobChoiceOf, jobsToChoose, searchJobs } from './job-choice';

/*
 * Which Jobs Choose job lists and how its search finds them (Design Note 4.14-T1, data flow 3 and 4): Active Jobs with
 * no Estimate, in the server's order; every word typed in the title, the Customer's name or the address.
 */

const DUCTS = jobListItem('Duct cleaning, upstairs unit', {
  id: 'j-ducts',
  customerName: 'Dana Pryor',
  address: '14 Oak St, Austin, TX 78701',
  customerPhones: ['5125550187', '5125550111'],
  nextVisit: jobListVisit('2026-12-01', 'Clean the ducts'),
});
const DECK = jobListItem('Deck board repair', {
  id: 'j-deck',
  customerName: 'Owen Talbot',
  address: '3 Mill Rd, Pflugerville, TX 78660',
});
const FAN = jobListItem('Ceiling fan install, living room', {
  id: 'j-fan',
  customerName: 'Marcus Bell',
});
const GATE = jobListItem('Gate latch fix', {
  id: 'j-gate',
  customerName: 'Rosa Peña',
  address: '51 Pine Ct, Austin, TX 78702',
});

describe('jobsToChoose', () => {
  it('keeps the Active Jobs with no Estimate, in the order given', () => {
    expect(jobsToChoose([DUCTS, DECK, FAN]).map((job) => job.id)).toEqual([
      'j-ducts',
      'j-deck',
      'j-fan',
    ]);
  });

  it('leaves out a Job with an Estimate, and a Canceled or a Completed Job', () => {
    const items = [
      { ...DUCTS, hasEstimate: true },
      DECK,
      { ...FAN, status: JobStatus.Canceled, canceledOn: '2026-11-30' },
      { ...GATE, status: JobStatus.Completed, paidOn: '2026-11-30' },
    ];

    expect(jobsToChoose(items).map((job) => job.id)).toEqual(['j-deck']);
  });

  it('gives an empty list for no Jobs', () => {
    expect(jobsToChoose([])).toEqual([]);
  });
});

describe('searchJobs', () => {
  const all = [DUCTS, DECK, FAN, GATE];

  it('keeps every Job for an empty or blank text', () => {
    expect(searchJobs(all, '')).toEqual(all);
    expect(searchJobs(all, '   ')).toEqual(all);
  });

  it('finds every word in any order across the title and the name ("duct dana")', () => {
    expect(searchJobs(all, 'duct dana').map((job) => job.id)).toEqual(['j-ducts']);
    expect(searchJobs(all, 'DANA   Duct').map((job) => job.id)).toEqual(['j-ducts']);
  });

  it('searches the address too', () => {
    expect(searchJobs(all, 'pflugerville').map((job) => job.id)).toEqual(['j-deck']);
    expect(searchJobs(all, 'austin').map((job) => job.id)).toEqual(['j-ducts', 'j-gate']);
  });

  it('ignores case and accents', () => {
    expect(searchJobs(all, 'pena').map((job) => job.id)).toEqual(['j-gate']);
    expect(searchJobs(all, 'PEÑA').map((job) => job.id)).toEqual(['j-gate']);
  });

  it('finds nothing when one word is missing ("faucet", "duct marcus")', () => {
    expect(searchJobs(all, 'faucet')).toEqual([]);
    expect(searchJobs(all, 'duct marcus')).toEqual([]);
  });

  it('does not search the Visit purpose or the phone', () => {
    // "Clean the ducts" is the Visit purpose; the title says "Duct cleaning".
    expect(searchJobs(all, 'ducts')).toEqual([]);
    expect(searchJobs(all, '5125550187')).toEqual([]);
  });
});

describe('jobChoiceOf', () => {
  it('keeps the id, the title, the name, the address and the first phone', () => {
    expect(jobChoiceOf(DUCTS)).toEqual({
      id: 'j-ducts',
      description: 'Duct cleaning, upstairs unit',
      customerName: 'Dana Pryor',
      address: '14 Oak St, Austin, TX 78701',
      firstPhone: '5125550187',
    });
  });

  it('has no address and no phone when the Job and the Customer have none', () => {
    expect(jobChoiceOf(FAN)).toEqual({
      id: 'j-fan',
      description: 'Ceiling fan install, living room',
      customerName: 'Marcus Bell',
      address: undefined,
      firstPhone: undefined,
    });
  });
});

describe('jobChoiceFromJob', () => {
  it('keeps the id, the title, the name, the address and the phone of the Job as read again', () => {
    expect(jobChoiceFromJob(estimateJob({ id: 'j-ducts' }))).toEqual({
      id: 'j-ducts',
      description: 'Spring cleanup, mulch beds and weekly mowing',
      customerName: 'Maple Grove Townhomes',
      address: '418 Cedar Lane, Springfield, IL 62704',
      firstPhone: '5550134472',
    });
  });

  it('has no address and no phone when the Job and the Customer have none', () => {
    const job = estimateJob({ address: undefined });
    job.customer.phone = undefined;

    expect(jobChoiceFromJob(job)).toMatchObject({ address: undefined, firstPhone: undefined });
  });
});
