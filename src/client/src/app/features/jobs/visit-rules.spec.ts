import {
  VISIT_MESSAGES,
  endsNextDay,
  isVisitOver,
  requestOf,
  toFieldTime,
  toRequestTime,
  visitEndErrors,
  visitModelOf,
  visitOfModel,
  visitPurposeErrors,
  visitViewOf,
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
