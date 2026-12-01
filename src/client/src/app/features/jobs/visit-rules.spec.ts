import {
  VISIT_MESSAGES,
  endsNextDay,
  firstOverlap,
  isVisitOver,
  overlapWarning,
  requestOf,
  toFieldTime,
  toRequestTime,
  visitEndErrors,
  visitModelOf,
  visitOfModel,
  visitPurposeErrors,
  visitViewOf,
  visitWindow,
} from './visit-rules';
import { VisitView } from './visit-view';

/* The Visit rules (Design Note 3.3-T2c): `isVisitOver` is a copy of the server's `JobRules.IsVisitLocked`. */

function visit(date: string, startTime: string, endTime: string): VisitView {
  return { date, startTime, endTime, purpose: 'Mow the lawn' };
}

describe('isVisitOver', () => {
  it.each([
    // A Visit within one day is over at midnight after its day, not at its end.
    [visit('2026-11-25', '07:00:00', '08:00:00'), '2026-11-25', '23:59', false],
    [visit('2026-11-25', '07:00:00', '08:00:00'), '2026-11-26', '00:00', true],
    [visit('2026-11-24', '10:00:00', '12:00:00'), '2026-11-25', '00:30', true],
    // A Visit that ends the next day is over at its end on that day.
    [visit('2026-11-24', '22:00:00', '01:00:00'), '2026-11-25', '00:59', false],
    [visit('2026-11-24', '22:00:00', '01:00:00'), '2026-11-25', '01:00', true],
    [visit('2026-11-30', '22:00:00', '01:00:00'), '2026-12-01', '00:59', false],
    [visit('2026-11-30', '22:00:00', '01:00:00'), '2026-12-01', '01:00', true],
    [visit('2026-12-31', '23:00:00', '00:30:00'), '2027-01-01', '00:29', false],
    [visit('2026-12-31', '23:00:00', '00:30:00'), '2027-01-01', '00:30', true],
    // An end at midnight the next day is over then: the same moment as the day's end.
    [visit('2026-11-25', '22:00:00', '00:00:00'), '2026-11-25', '23:59', false],
    [visit('2026-11-25', '22:00:00', '00:00:00'), '2026-11-26', '00:00', true],
    // Later days are never over.
    [visit('2026-11-27', '10:00:00', '12:00:00'), '2026-11-25', '09:00', false],
  ])('%o at %s %s: %s', (shown, date, time, over) => {
    expect(isVisitOver(shown, { date, time })).toBe(over);
  });
});

describe('endsNextDay', () => {
  it('is true only for an end earlier than the start', () => {
    expect(endsNextDay('22:00', '01:00')).toBe(true);
    expect(endsNextDay('22:00:00', '01:00:00')).toBe(true);
    expect(endsNextDay('08:00', '10:00')).toBe(false);
    expect(endsNextDay('08:00', '08:00')).toBe(false);
    expect(endsNextDay('', '01:00')).toBe(false);
    expect(endsNextDay('22:00', '')).toBe(false);
  });
});

describe('the time conversions', () => {
  it('turns HH:mm:ss into HH:mm and back', () => {
    expect(toFieldTime('14:30:00')).toBe('14:30');
    expect(toFieldTime('')).toBe('');
    expect(toRequestTime('14:30')).toBe('14:30:00');
    expect(toRequestTime('14:30:00')).toBe('14:30:00');
  });

  it('maps a request to a VisitView and back', () => {
    const request = {
      date: '2026-11-27',
      startTime: '09:00:00',
      endTime: '10:00:00',
      purpose: 'Fix',
    };
    expect(requestOf(visitViewOf(request))).toEqual(request);
  });

  it('fills the fields for Add visit and for a Visit, and emits what they hold', () => {
    expect(visitModelOf(null, '2026-11-25')).toEqual({
      date: '2026-11-25',
      start: '',
      end: '',
      purpose: '',
    });
    const shown = visit('2026-11-27', '22:00:00', '01:00:00');
    const model = visitModelOf(shown, '2026-11-25');
    expect(model).toEqual({
      date: '2026-11-27',
      start: '22:00',
      end: '01:00',
      purpose: 'Mow the lawn',
    });
    expect(visitOfModel({ ...model, purpose: '  Mow\nthe lawn  ' })).toEqual({
      ...shown,
      purpose: 'Mow the lawn',
    });
  });
});

describe('the field rules', () => {
  it('refuses an end equal to the start, and takes an earlier one', () => {
    expect(visitEndErrors('', '08:00').map((e) => e.message)).toEqual([VISIT_MESSAGES.endRequired]);
    expect(visitEndErrors('08:00', '08:00').map((e) => e.message)).toEqual([
      VISIT_MESSAGES.endNotAfterStart,
    ]);
    expect(visitEndErrors('07:00', '08:00')).toEqual([]);
    expect(visitEndErrors('09:00', '')).toEqual([]);
  });

  it('needs a Purpose of up to 100 characters after trimming', () => {
    expect(visitPurposeErrors('   ').map((e) => e.message)).toEqual([
      VISIT_MESSAGES.purposeRequired,
    ]);
    expect(visitPurposeErrors(` ${'a'.repeat(100)} `)).toEqual([]);
    expect(visitPurposeErrors('a'.repeat(101)).map((e) => e.message)).toEqual([
      VISIT_MESSAGES.purposeTooLong,
    ]);
  });
});

/* The overlap warning (Design Note 3.3-T4, decision C2): windows in minutes from midnight of the picked day. */

function slot(date: string, startTime: string, endTime: string) {
  return { date, startTime, endTime };
}

describe('visitWindow', () => {
  it.each([
    // The picked day: its own minutes; an end earlier than the start is the next day.
    [slot('2026-11-25', '10:00', '12:00'), { start: 600, end: 720 }],
    [slot('2026-11-25', '22:00:00', '01:00:00'), { start: 1320, end: 1500 }],
    // The day before and the next day: 1440 minutes earlier or later.
    [slot('2026-11-24', '22:00:00', '01:00:00'), { start: -120, end: 60 }],
    [slot('2026-11-26', '00:30:00', '02:00:00'), { start: 1470, end: 1560 }],
  ])('%o on 2026-11-25 is %o', (visit, window) => {
    expect(visitWindow(visit, '2026-11-25')).toEqual(window);
  });

  it('crosses month and year ends', () => {
    expect(visitWindow(slot('2026-11-30', '22:00', '01:00'), '2026-12-01')).toEqual({
      start: -120,
      end: 60,
    });
    expect(visitWindow(slot('2027-01-01', '00:30', '02:00'), '2026-12-31')).toEqual({
      start: 1470,
      end: 1560,
    });
  });

  it.each([
    [slot('2026-11-25', '', '12:00')],
    [slot('2026-11-25', '10:00', '')],
    [slot('2026-11-25', '10:00', '10:00:00')],
    [slot('2026-11-23', '10:00', '12:00')],
    [slot('2026-11-27', '10:00', '12:00')],
  ])('is null for %o: a time missing, no length, or two days away', (visit) => {
    expect(visitWindow(visit, '2026-11-25')).toBeNull();
  });
});

describe('firstOverlap', () => {
  const DAY = '2026-11-25';

  function overlapOf(start: string, end: string, others: ReturnType<typeof slot>[]) {
    const window = visitWindow(slot(DAY, start, end), DAY);
    expect(window).not.toBeNull();
    return firstOverlap(window!, others, DAY);
  }

  it('finds a Visit the same day', () => {
    const other = slot(DAY, '10:00:00', '12:00:00');
    expect(overlapOf('11:00', '12:30', [other])).toEqual({ visit: other, day: 'same' });
  });

  it('finds nothing for windows that only touch', () => {
    expect(overlapOf('12:00', '13:00', [slot(DAY, '10:00:00', '12:00:00')])).toBeNull();
    expect(overlapOf('08:00', '10:00', [slot(DAY, '10:00:00', '12:00:00')])).toBeNull();
  });

  it('finds a Visit of the day before that runs past midnight', () => {
    const other = slot('2026-11-24', '22:00:00', '01:00:00');
    expect(overlapOf('00:30', '02:00', [other])).toEqual({ visit: other, day: 'before' });
  });

  it('finds a Visit of the next day for a window that runs past midnight', () => {
    const other = slot('2026-11-26', '00:30:00', '02:00:00');
    expect(overlapOf('22:00', '01:00', [other])).toEqual({ visit: other, day: 'next' });
  });

  it('names the one that starts earliest when several overlap', () => {
    const later = slot(DAY, '11:30:00', '13:00:00');
    const earlier = slot(DAY, '10:00:00', '12:00:00');
    const dayBefore = slot('2026-11-24', '23:00:00', '00:30:00');
    expect(overlapOf('11:00', '12:30', [later, earlier])).toEqual({ visit: earlier, day: 'same' });
    expect(overlapOf('00:00', '12:30', [later, earlier, dayBefore])).toEqual({
      visit: dayBefore,
      day: 'before',
    });
  });

  it('names the one that ends first when two start at the same minute, whatever their order', () => {
    const longer = slot(DAY, '10:00:00', '12:00:00');
    const shorter = slot(DAY, '10:00:00', '11:00:00');
    expect(overlapOf('10:30', '11:30', [longer, shorter])).toEqual({ visit: shorter, day: 'same' });
    expect(overlapOf('10:30', '11:30', [shorter, longer])).toEqual({ visit: shorter, day: 'same' });
  });

  it('skips Visits with no window and finds nothing in an empty list', () => {
    expect(overlapOf('11:00', '12:30', [slot('2026-11-27', '11:00:00', '12:00:00')])).toBeNull();
    expect(overlapOf('11:00', '12:30', [])).toBeNull();
  });
});

describe('overlapWarning', () => {
  it.each([
    [
      'same',
      slot('2026-11-25', '10:00:00', '12:00:00'),
      'You have another visit 10:00 AM–12:00 PM that day.',
    ],
    [
      'before',
      slot('2026-11-24', '22:00:00', '01:00:00'),
      'You have another visit 10:00 PM–1:00 AM the day before.',
    ],
    [
      'next',
      slot('2026-11-26', '00:30:00', '02:00:00'),
      'You have another visit 12:30 AM–2:00 AM the next day.',
    ],
  ] as const)('names a Visit of %s', (day, visit, warning) => {
    expect(overlapWarning({ visit, day })).toBe(warning);
  });

  it('cuts seconds and a fraction from the server instead of throwing', () => {
    const visit = slot('2026-11-25', '10:00:00.5000000', '12:00:30');
    expect(overlapWarning({ visit, day: 'same' })).toBe(
      'You have another visit 10:00 AM–12:00 PM that day.',
    );
  });
});
