import { ERROR_MESSAGES } from '../../api/error-messages';
import { ApiProblemDetailsCode } from '../../api/generated/api-client';
import {
  EXPENSE_NAME_MAX_LENGTH,
  addAmount,
  cleanExpenseName,
  expenseAmountError,
  expenseNameError,
} from './expense-rules';

/*
 * The Expense field rules (Design Note 6.1-T2, decision 7): the server's order, one error at a time, the name counted
 * after it is trimmed and NFC-normalised, as the server's `JobRules.CleanText` and `OneLineTextValidator`.
 */

const NAME_REQUIRED = ERROR_MESSAGES[ApiProblemDetailsCode.Expense_name_required];
const NAME_ONE_LINE = ERROR_MESSAGES[ApiProblemDetailsCode.Expense_name_one_line];
const NAME_TOO_LONG = ERROR_MESSAGES[ApiProblemDetailsCode.Expense_name_too_long];
const AMOUNT = ERROR_MESSAGES[ApiProblemDetailsCode.Expense_amount_out_of_range];

describe('expense rules', () => {
  it('uses the texts of the story', () => {
    expect([NAME_REQUIRED, NAME_ONE_LINE, NAME_TOO_LONG, AMOUNT]).toEqual([
      'Add an expense name.',
      'Keep the expense name on one line.',
      'This is too long. Please shorten it.',
      'Enter an amount more than $0.',
    ]);
    expect(EXPENSE_NAME_MAX_LENGTH).toBe(100);
  });

  describe('cleanExpenseName', () => {
    it('removes the spaces at the start and end and keeps those inside', () => {
      expect(cleanExpenseName('  Mulch, 12 bags  ')).toBe('Mulch, 12 bags');
      expect(cleanExpenseName('\tFuel ')).toBe('Fuel');
    });

    it('normalises to NFC, as the server does', () => {
      const cleaned = cleanExpenseName('Café supplies');

      expect(cleaned).toBe('Café supplies');
      expect(cleaned).toHaveLength(13);
    });
  });

  describe('expenseNameError', () => {
    it.each([
      ['empty', ''],
      ['spaces only', '    '],
      ['tabs and spaces', ' \t  '],
    ])('%s: "Add an expense name."', (_, name) => {
      expect(expenseNameError(name)).toBe(NAME_REQUIRED);
    });

    it.each([
      ['\\n', '\n'],
      ['\\r\\n', '\r\n'],
      ['\\r', '\r'],
      ['U+0085', '\u0085'],
      ['U+2028', ' '],
      ['U+2029', ' '],
    ])(
      'a line break (%s) inside the name: "Keep the expense name on one line."',
      (_, lineBreak) => {
        expect(expenseNameError(`Mulch${lineBreak}12 bags`)).toBe(NAME_ONE_LINE);
      },
    );

    it('a line break at the start or end is removed with the spaces, as the server trims it', () => {
      expect(expenseNameError('Fuel\n')).toBeNull();
      expect(expenseNameError(' \n ')).toBe(NAME_REQUIRED);
    });

    it('101 characters: "This is too long. Please shorten it."', () => {
      expect(expenseNameError('a'.repeat(101))).toBe(NAME_TOO_LONG);
    });

    it('100 characters are fine, also with spaces around them', () => {
      expect(expenseNameError('a'.repeat(100))).toBeNull();
      expect(expenseNameError(`  ${'a'.repeat(100)}  `)).toBeNull();
    });

    it('counts the characters after NFC, as the server does', () => {
      // 99 letters and "e" with a combining accent: 101 code units typed, 100 after NFC.
      expect(expenseNameError(`${'a'.repeat(99)}é`)).toBeNull();
    });

    it('shows one error at a time, in the server order: a line break before the length', () => {
      expect(expenseNameError(`${'a'.repeat(120)}\nb`)).toBe(NAME_ONE_LINE);
    });

    it('takes any other characters', () => {
      expect(expenseNameError('Fuel & oil, 5 gal (#2) / 50% off')).toBeNull();
      expect(expenseNameError('Mulch')).toBeNull();
    });
  });

  describe('expenseAmountError', () => {
    it.each([
      ['empty', null],
      ['$0.00', 0],
    ])('%s: "Enter an amount more than $0."', (_, amount) => {
      expect(expenseAmountError(amount)).toBe(AMOUNT);
    });

    it.each([0.01, 60, 999999.99])('%s is fine', (amount) => {
      expect(expenseAmountError(amount)).toBeNull();
    });
  });

  describe('addAmount', () => {
    it('adds in whole cents, so no float error shows', () => {
      expect(addAmount(0.1, 0.2)).toBe(0.3);
      expect(addAmount(10.1, 20.2)).toBe(30.3);
    });

    it('adds to an empty total and to a large one', () => {
      expect(addAmount(0, 60)).toBe(60);
      expect(addAmount(75, 1240)).toBe(1315);
      expect(addAmount(18999999.81, 999999.99)).toBe(19999999.8);
    });
  });
});
