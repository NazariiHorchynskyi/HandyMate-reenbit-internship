import {
  caretAfter,
  countBefore,
  dropLeadingZeros,
  formatMoney,
  groupThousands,
  insertedText,
  isDecimalComma,
  isInsertable,
  isMoneyText,
  parseMoney,
  stripSeparators,
} from './money-text-rules';

describe('money text rules', () => {
  it.each(['', '.', '0', '0.', '00', '80.', '12.05', '.5', '999999.99'])(
    'takes %j while typing',
    (plain) => {
      expect(isMoneyText(plain)).toBe(true);
    },
  );

  it.each(['a', '-5', '1.2.3', '12.555', '1000000', '1000000.0', '999999.991', '1,234'])(
    'refuses %j',
    (plain) => {
      expect(isMoneyText(plain)).toBe(false);
    },
  );

  it('lets only digits and decimal points be inserted', () => {
    expect(isInsertable('1234.5')).toBe(true);
    expect(isInsertable('')).toBe(true);
    expect(isInsertable('$5')).toBe(false);
    expect(isInsertable('1,234')).toBe(false);
    expect(isInsertable('twelve')).toBe(false);
  });

  it('sees a decimal comma only in a single inserted ","', () => {
    expect(isDecimalComma(',')).toBe(true);
    expect(isDecimalComma('')).toBe(false);
    expect(isDecimalComma('.')).toBe(false);
    expect(isDecimalComma(',,')).toBe(false);
    expect(isDecimalComma('12,49')).toBe(false);
    expect(isDecimalComma('1,234.50')).toBe(false);
  });

  it('drops leading zeros before another digit and says how many', () => {
    expect(dropLeadingZeros('007')).toEqual({ text: '7', dropped: 2 });
    expect(dropLeadingZeros('00')).toEqual({ text: '0', dropped: 1 });
    expect(dropLeadingZeros('0')).toEqual({ text: '0', dropped: 0 });
    expect(dropLeadingZeros('0.5')).toEqual({ text: '0.5', dropped: 0 });
    expect(dropLeadingZeros('000.5')).toEqual({ text: '0.5', dropped: 2 });
  });

  it('groups the whole-number part and keeps the rest as typed', () => {
    expect(groupThousands('1234.5')).toBe('1,234.5');
    expect(groupThousands('1234.')).toBe('1,234.');
    expect(groupThousands('999999.99')).toBe('999,999.99');
    expect(groupThousands('100')).toBe('100');
    expect(groupThousands('1234')).toBe('1,234');
    expect(groupThousands('123456')).toBe('123,456');
    expect(groupThousands('1234567')).toBe('1,234,567');
    expect(groupThousands('.5')).toBe('.5');
    expect(stripSeparators('999,999.99')).toBe('999999.99');
  });

  it('reads the amount, and null for an empty text or a lone point', () => {
    expect(parseMoney('1234.5')).toBe(1234.5);
    expect(parseMoney('80.')).toBe(80);
    expect(parseMoney('')).toBeNull();
    expect(parseMoney('.')).toBeNull();
  });

  it('formats an amount with 2 decimal places and separators', () => {
    expect(formatMoney(1234.5)).toBe('1,234.50');
    expect(formatMoney(0)).toBe('0.00');
    expect(formatMoney(999999.99)).toBe('999,999.99');
  });

  it('maps a caret across separators', () => {
    expect(countBefore('1,234', 3)).toBe(2);
    expect(caretAfter('1,234', 2)).toBe(3);
    expect(caretAfter('1,234', 1)).toBe(1);
    expect(caretAfter('1,234', 0)).toBe(0);
    expect(caretAfter('1,234', 9)).toBe(5);
  });

  it('finds what was inserted between two texts', () => {
    expect(insertedText('12', '12a')).toBe('a');
    expect(insertedText('1,234', '1,a234')).toBe('a');
    expect(insertedText('12', '121,234.5')).toBe('1,234.5');
    expect(insertedText('1,234.50', '9')).toBe('9');
    expect(insertedText('12', '1')).toBe('');
    // Repeated digits: where the new one went is ambiguous, but what went in is not.
    expect(insertedText('11', '111')).toBe('1');
  });
});
