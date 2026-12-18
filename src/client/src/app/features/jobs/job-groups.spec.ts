import {
  JobListItemResponse,
  JobListVisitResponse,
  JobStatus,
} from '../../api/generated/api-client';
import { JOB_TABS, groupJobs, matchJobs, tabOf } from './job-groups';

function visit(date: string, startTime = '08:00:00'): JobListVisitResponse {
  return { date, startTime, endTime: '09:00:00', purpose: 'Look at it' };
}

let count = 0;

function job(name: string, more: Partial<JobListItemResponse> = {}): JobListItemResponse {
  count++;
  return {
    id: `id-${count}`,
    description: name,
    status: JobStatus.Active,
    address: undefined,
    customerName: 'Oakridge Apartments',
    customerPhones: [],
    nextVisit: undefined,
    lastVisit: undefined,
    paidOn: undefined,
    canceledOn: undefined,
    hasEstimate: false,
    hasInvoice: false,
    ...more,
  };
}

/** Job with a next Visit on `date`, named by it. */
function on(date: string, startTime?: string, name = date): JobListItemResponse {
  return job(name, { nextVisit: visit(date, startTime) });
}

function names(groups: ReturnType<typeof groupJobs>): [string | undefined, string[]][] {
  return groups.map((group) => [group.title, group.jobs.map((j) => j.description)]);
}

// 2026-11-30 is a Monday.
const MONDAY = '2026-11-30';

describe('groupJobs, Active', () => {
  it('puts Visits of 11/30, 12/01, 12/03, 12/08 and 12/16 under Today, Tomorrow, Later this week, Next week and Upcoming', () => {
    const items = [
      on('2026-12-16'),
      on('2026-12-08'),
      on('2026-12-03'),
      on('2026-12-01'),
      on('2026-11-30'),
    ];

    expect(names(groupJobs(items, 'active', MONDAY))).toEqual([
      ['Today', ['2026-11-30']],
      ['Tomorrow', ['2026-12-01']],
      ['Later this week', ['2026-12-03']],
      ['Next week', ['2026-12-08']],
      ['Upcoming', ['2026-12-16']],
    ]);
  });

  it('leaves out the groups with no Job', () => {
    expect(names(groupJobs([on('2026-12-01')], 'active', MONDAY))).toEqual([
      ['Tomorrow', ['2026-12-01']],
    ]);
    expect(groupJobs([], 'active', MONDAY)).toEqual([]);
  });

  it('ends Later this week on Sunday and starts Next week on the next Monday (weeks start on Monday)', () => {
    const items = [
      on('2026-12-06', undefined, 'Sunday'),
      on('2026-12-07', undefined, 'next Monday'),
      on('2026-12-13', undefined, 'next Sunday'),
      on('2026-12-14', undefined, 'Monday after'),
    ];

    expect(names(groupJobs(items, 'active', MONDAY))).toEqual([
      ['Later this week', ['Sunday']],
      ['Next week', ['next Monday', 'next Sunday']],
      ['Upcoming', ['Monday after']],
    ]);
  });

  it('on a Saturday, Tomorrow is the Sunday and Later this week is empty', () => {
    const items = [on('2026-12-05', undefined, 'Saturday'), on('2026-12-06', undefined, 'Sunday')];

    expect(names(groupJobs(items, 'active', '2026-12-05'))).toEqual([
      ['Today', ['Saturday']],
      ['Tomorrow', ['Sunday']],
    ]);
  });

  it('on a Sunday, Tomorrow is a Monday of next week and Next week starts on Tuesday', () => {
    const items = [
      on('2026-12-06', undefined, 'Sunday'),
      on('2026-12-07', undefined, 'Monday'),
      on('2026-12-08', undefined, 'Tuesday'),
      on('2026-12-13', undefined, 'next Sunday'),
      on('2026-12-14', undefined, 'Monday after'),
    ];

    expect(names(groupJobs(items, 'active', '2026-12-06'))).toEqual([
      ['Today', ['Sunday']],
      ['Tomorrow', ['Monday']],
      ['Next week', ['Tuesday', 'next Sunday']],
      ['Upcoming', ['Monday after']],
    ]);
  });

  it('counts across a month and a year end', () => {
    const items = [on('2027-01-01', undefined, 'new year'), on('2027-01-03', undefined, 'Sunday')];

    // Thursday 12/31: tomorrow is Friday 01/01; Sunday 01/03 is later this week.
    expect(names(groupJobs(items, 'active', '2026-12-31'))).toEqual([
      ['Tomorrow', ['new year']],
      ['Later this week', ['Sunday']],
    ]);
  });

  it('puts a Visit that began yesterday under Today, with its own date', () => {
    const started = on('2026-11-29', '22:00:00', 'started yesterday');

    expect(names(groupJobs([started], 'active', MONDAY))).toEqual([
      ['Today', ['started yesterday']],
    ]);
    expect(groupJobs([started], 'active', MONDAY)[0].jobs[0].nextVisit?.date).toBe('2026-11-29');
  });

  it('orders a group by date, then start time, then the server order', () => {
    const items = [
      on('2026-12-03', '10:00:00', 'Thu 10 first'),
      on('2026-12-02', '15:00:00', 'Wed 3 PM'),
      on('2026-12-03', '08:00:00', 'Thu 8'),
      on('2026-12-03', '10:00:00', 'Thu 10 second'),
    ];

    expect(names(groupJobs(items, 'active', MONDAY))).toEqual([
      ['Later this week', ['Wed 3 PM', 'Thu 8', 'Thu 10 first', 'Thu 10 second']],
    ]);
  });

  it('puts Jobs with no next Visit under Visits done by the last Visit, newest first', () => {
    const items = [
      job('older', { lastVisit: visit('2026-11-19') }),
      job('earlier that day', { lastVisit: visit('2026-11-27', '08:00:00') }),
      job('newest', { lastVisit: visit('2026-11-27', '14:00:00') }),
      job('no visit at all'),
      on('2026-11-30', undefined, 'today'),
    ];

    expect(names(groupJobs(items, 'active', MONDAY))).toEqual([
      ['Today', ['today']],
      ['Visits done', ['newest', 'earlier that day', 'older', 'no visit at all']],
    ]);
  });

  it('puts a Job moved back to Active with every Visit past under Visits done, and in no other tab (Story 3.5)', () => {
    // The list item as the server sends it after Move to Active: Active, no cancel date, no next Visit, and the Estimate
    // and Invoice it had. The server side (canceledOn cleared, nextVisit null) is the 3.5 and 3.7 server tests' part.
    const moved = job('moved back', {
      lastVisit: visit('2026-11-24'),
      hasEstimate: true,
      hasInvoice: true,
    });
    const items = [moved, on('2026-12-01', undefined, 'tomorrow')];

    expect(names(groupJobs(items, 'active', MONDAY))).toEqual([
      ['Tomorrow', ['tomorrow']],
      ['Visits done', ['moved back']],
    ]);
    expect(groupJobs(items, 'completed', MONDAY)).toEqual([]);
    expect(groupJobs(items, 'canceled', MONDAY)).toEqual([]);
  });

  it('shows only Active Jobs, whatever their Visits', () => {
    const items = [
      job('paid', { status: JobStatus.Completed, nextVisit: visit('2026-11-30') }),
      job('canceled', { status: JobStatus.Canceled, nextVisit: visit('2026-11-30') }),
    ];

    expect(groupJobs(items, 'active', MONDAY)).toEqual([]);
  });
});

describe('groupJobs, Completed and Canceled', () => {
  it('sorts Completed by the payment date, newest first, in one band with no heading', () => {
    const items = [
      job('Nov 20', { status: JobStatus.Completed, paidOn: '2026-11-20' }),
      job('Nov 28', { status: JobStatus.Completed, paidOn: '2026-11-28' }),
      job('Nov 25', { status: JobStatus.Completed, paidOn: '2026-11-25' }),
      job('canceled', { status: JobStatus.Canceled, canceledOn: '2026-11-29' }),
      job('active', { nextVisit: visit('2026-11-30') }),
    ];

    expect(names(groupJobs(items, 'completed', MONDAY))).toEqual([
      [undefined, ['Nov 28', 'Nov 25', 'Nov 20']],
    ]);
  });

  it('sorts Canceled by the cancel date, newest first, keeping the server order for the same day', () => {
    const items = [
      job('Nov 03', { status: JobStatus.Canceled, canceledOn: '2026-11-03' }),
      job('Nov 26 a', { status: JobStatus.Canceled, canceledOn: '2026-11-26' }),
      job('Nov 26 b', { status: JobStatus.Canceled, canceledOn: '2026-11-26' }),
      job('Nov 18', { status: JobStatus.Canceled, canceledOn: '2026-11-18' }),
    ];

    expect(names(groupJobs(items, 'canceled', MONDAY))).toEqual([
      [undefined, ['Nov 26 a', 'Nov 26 b', 'Nov 18', 'Nov 03']],
    ]);
  });

  it('has no band for an empty tab, and puts a Job with no date last', () => {
    expect(groupJobs([], 'completed', MONDAY)).toEqual([]);
    expect(groupJobs([on('2026-11-30')], 'canceled', MONDAY)).toEqual([]);
    const items = [
      job('none', { status: JobStatus.Completed }),
      job('dated', { status: JobStatus.Completed, paidOn: '2026-11-01' }),
    ];

    expect(names(groupJobs(items, 'completed', MONDAY))).toEqual([[undefined, ['dated', 'none']]]);
  });
});

describe('matchJobs', () => {
  const ITEMS = [
    job('Install gutter guards', {
      customerName: 'Cedar Point Fitness',
      customerPhones: ['5550101111'],
      address: '9 Elm Street',
      nextVisit: { ...visit('2026-12-03'), purpose: 'Measure the porch' },
    }),
    job('Fix the sink', {
      customerName: 'Café Rosé',
      customerPhones: ['5550104417', '5552345678'],
    }),
    job('Paint fence, Apt 2', { customerName: 'Oakridge Apartments', customerPhones: [] }),
  ];

  const found = (text: string) => matchJobs(ITEMS, text).map((j) => j.description);

  it('keeps every Job, in the server order, for an empty or blank text', () => {
    expect(found('')).toEqual(['Install gutter guards', 'Fix the sink', 'Paint fence, Apt 2']);
    expect(found('   ')).toEqual(found(''));
  });

  it('finds by the description and by the Customer name, ignoring case and accents', () => {
    expect(found('GUTTER')).toEqual(['Install gutter guards']);
    expect(found('cafe rose')).toEqual(['Fix the sink']);
    expect(found(' oakridge ')).toEqual(['Paint fence, Apt 2']);
    expect(found('Fitness')).toEqual(['Install gutter guards']);
  });

  it('finds the digits of a phone anywhere in any phone, typed in any format', () => {
    expect(found('(555) 010')).toEqual(['Install gutter guards', 'Fix the sink']);
    expect(found('555-01')).toEqual(['Install gutter guards', 'Fix the sink']);
    expect(found('234-5678')).toEqual(['Fix the sink']);
    expect(found('5550104417')).toEqual(['Fix the sink']);
  });

  it('does not search phones when the text has a letter, and never the address or the purpose', () => {
    expect(found('Apt 2')).toEqual(['Paint fence, Apt 2']);
    expect(found('555a')).toEqual([]);
    expect(found('Elm')).toEqual([]);
    expect(found('porch')).toEqual([]);
  });

  it('finds nothing when nothing matches', () => {
    expect(found('zzz')).toEqual([]);
  });
});

describe('tabOf', () => {
  it('reads a ?tab= value, with Active for none or an unknown one', () => {
    expect(tabOf('completed')).toBe('completed');
    expect(tabOf('canceled')).toBe('canceled');
    expect(tabOf('active')).toBe('active');
    expect(tabOf(null)).toBe('active');
    expect(tabOf('paid')).toBe('active');
    expect(JOB_TABS.map((entry) => entry.label)).toEqual(['Active', 'Completed', 'Canceled']);
  });
});
