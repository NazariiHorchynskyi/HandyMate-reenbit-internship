import {
  DEFAULT_TIME,
  HOUR_ROWS,
  MINUTE_ROWS,
  PERIOD_ROWS,
  hourAfter,
  loopIndex,
  middleRow,
  openingTime,
  rowAt,
  steppedIndex,
  timeParts,
  timeValue,
} from './time-wheel';

describe('time-wheel', () => {
  describe('the rows', () => {
    it('has the hours 1 to 12, the minutes 00 to 59, and AM and PM', () => {
      expect(HOUR_ROWS).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12']);
      expect(MINUTE_ROWS).toHaveLength(60);
      expect(MINUTE_ROWS[0]).toBe('00');
      expect(MINUTE_ROWS[5]).toBe('05');
      expect(MINUTE_ROWS[59]).toBe('59');
      expect(PERIOD_ROWS).toEqual(['AM', 'PM']);
    });
  });

  describe('timeParts and timeValue', () => {
    it('shows 18:13 as 6 : 13 PM and gives 18:13 back', () => {
      expect(timeParts('18:13')).toEqual({ hour: 6, minute: 13, period: 'PM' });
      expect(timeValue({ hour: 6, minute: 13, period: 'PM' })).toBe('18:13');
    });

    it('takes the seconds the API sends and drops them', () => {
      expect(timeParts('10:00:00')).toEqual({ hour: 10, minute: 0, period: 'AM' });
    });

    it('turns 12 AM into 00 and 12 PM into 12', () => {
      expect(timeValue({ hour: 12, minute: 0, period: 'AM' })).toBe('00:00');
      expect(timeValue({ hour: 12, minute: 0, period: 'PM' })).toBe('12:00');
      expect(timeParts('00:00')).toEqual({ hour: 12, minute: 0, period: 'AM' });
      expect(timeParts('12:00')).toEqual({ hour: 12, minute: 0, period: 'PM' });
    });

    it('gives every value of the day back unchanged', () => {
      for (let minutes = 0; minutes < 24 * 60; minutes += 7) {
        const value = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
        expect(timeValue(timeParts(value)!)).toBe(value);
      }
    });

    it('has no parts for an empty or invalid value', () => {
      expect(timeParts('')).toBeNull();
      expect(timeParts('24:00')).toBeNull();
      expect(timeParts('7:5')).toBeNull();
      expect(timeParts('10:60')).toBeNull();
    });
  });

  describe('openingTime', () => {
    it("opens on the field's own value", () => {
      expect(openingTime('18:13', '08:00')).toBe('18:13');
      expect(openingTime('10:00:00')).toBe('10:00');
    });

    it('opens an empty Start time on 8:00 AM', () => {
      expect(openingTime('')).toBe(DEFAULT_TIME);
      expect(DEFAULT_TIME).toBe('08:00');
    });

    it('opens an empty End time one hour after the Start time, past midnight too', () => {
      expect(openingTime('', '18:13')).toBe('19:13');
      expect(openingTime('', '23:30')).toBe('00:30');
      expect(hourAfter('11:45')).toBe('12:45');
    });

    it('opens an empty End time on 8:00 AM with no Start time', () => {
      expect(openingTime('', '')).toBe('08:00');
    });
  });

  describe('rowAt', () => {
    it('takes the nearest row and stays in the list', () => {
      expect(rowAt(0, 44, 36)).toBe(0);
      expect(rowAt(21, 44, 36)).toBe(0);
      expect(rowAt(23, 44, 36)).toBe(1);
      expect(rowAt(44 * 13, 44, 36)).toBe(13);
      expect(rowAt(-30, 44, 36)).toBe(0);
      expect(rowAt(44 * 40, 44, 36)).toBe(35);
    });

    it('settles a stop between two rows on one of them', () => {
      expect(rowAt(44 * 7 + 22.5, 44, 36)).toBe(8);
      expect(rowAt(44 * 7 + 21.5, 44, 36)).toBe(7);
    });

    it('gives the first row with no layout (a row 0 high)', () => {
      expect(rowAt(100, 0, 36)).toBe(0);
    });
  });

  describe('the loop', () => {
    it('takes a row of any copy to its option, and re-centres it in the middle copy', () => {
      expect(loopIndex(0, 12)).toBe(0);
      expect(loopIndex(13, 12)).toBe(1);
      expect(loopIndex(35, 12)).toBe(11);
      expect(loopIndex(-1, 60)).toBe(59);
      expect(middleRow(1, 12)).toBe(10 * 12 + 1);
      expect(middleRow(59, 60)).toBe(2 * 60 + 59);
    });

    it('goes round on a looping wheel and stops at the ends of AM or PM', () => {
      expect(steppedIndex(59, 1, 60, true)).toBe(0);
      expect(steppedIndex(0, -1, 60, true)).toBe(59);
      expect(steppedIndex(58, 5, 60, true)).toBe(3);
      expect(steppedIndex(1, 1, 2, false)).toBe(1);
      expect(steppedIndex(0, -1, 2, false)).toBe(0);
    });
  });
});
