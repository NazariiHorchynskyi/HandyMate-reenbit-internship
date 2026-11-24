import { errorMessages } from './validation-messages';

describe('errorMessages', () => {
  it('lists the words of each error in order and skips errors without words', () => {
    expect(
      errorMessages([
        { kind: 'passwordTooShort', message: 'Use at least 8 characters.' },
        { kind: 'unknown' },
        { kind: 'passwordNoDigit', message: 'Add a digit (0–9).' },
      ]),
    ).toEqual(['Use at least 8 characters.', 'Add a digit (0–9).']);
    expect(errorMessages([])).toEqual([]);
  });
});
