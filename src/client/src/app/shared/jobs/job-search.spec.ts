import { jobListItem, jobListVisit } from './jobs.testing';
import { searchJobs } from './job-search';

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
