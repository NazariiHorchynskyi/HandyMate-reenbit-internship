import { ERROR_MESSAGES } from '../../api/error-messages';
import { ApiProblemDetailsCode } from '../../api/generated/api-client';
import {
  TAX_ERROR,
  TAX_NAME_MAX_LENGTH,
  cleanTaxName,
  isRateText,
  isZeroRate,
  normalizeRate,
  rateTextOf,
  rateValue,
  taxNameErrors,
  taxRateErrors,
} from './tax-rules';

describe('isRateText', () => {
  it.each([
    [''],
    ['.'],
    ['0'],
    ['0.'],
    ['.5'],
    ['8'],
    ['8.5'],
    ['8.87'],
    ['8.875'],
    ['8.500'],
    ['08'],
    ['99.999'],
    ['100'],
    ['100.'],
    ['100.000'],
  ])('accepts %j', (text) => {
    expect(isRateText(text)).toBe(true);
  });

  it.each([
    ['8.8755', 'a 4th decimal'],
    ['101', 'above 100'],
    ['100.001', 'above 100 by a decimal'],
    ['8,5', 'a decimal comma'],
    ['8..5', 'two dots'],
    ['8.5.', 'a second dot'],
    ['-1', 'a minus'],
    ['+1', 'a plus'],
    ['1e2', 'an exponent'],
    [' 8', 'a space'],
    ['8%', 'a percent sign'],
    ['abc', 'letters'],
    ['٨', 'a non-ASCII digit'],
  ])('ignores %j (%s)', (text) => {
    expect(isRateText(text)).toBe(false);
  });
});

describe('normalizeRate', () => {
  it.each([
    ['8.500', '8.5'],
    ['08', '8'],
    ['8.', '8'],
    ['.5', '0.5'],
    ['8.875', '8.875'],
    ['8.050', '8.05'],
    ['0', '0'],
    ['000', '0'],
    ['0.', '0'],
    ['0.000', '0'],
    ['100.000', '100'],
    ['10', '10'],
    ['', ''],
    ['.', ''],
  ])('shows %j as %j', (text, shown) => {
    expect(normalizeRate(text)).toBe(shown);
  });

  it('returns a text that breaks the rule as is', () => {
    expect(normalizeRate('8,5')).toBe('8,5');
  });
});

describe('rateValue', () => {
  it.each([
    ['8.875', 8.875],
    ['8.500', 8.5],
    ['.5', 0.5],
    ['0', 0],
    ['100', 100],
  ])('sends %j as %d', (text, value) => {
    expect(rateValue(text)).toBe(value);
  });

  it.each([[''], ['.'], ['8,5']])('has no value for %j', (text) => {
    expect(rateValue(text)).toBeNull();
  });
});

describe('rateTextOf', () => {
  it.each([
    [8.5, '8.5'],
    [8.875, '8.875'],
    [0, '0'],
    [100, '100'],
    [0.001, '0.001'],
  ])('shows the server rate %d as %j', (rate, text) => {
    expect(rateTextOf(rate)).toBe(text);
  });
});

describe('isZeroRate', () => {
  it.each([['0'], ['0.'], ['0.000'], ['000']])('%j is 0%', (text) => {
    expect(isZeroRate(text)).toBe(true);
  });

  it.each([[''], ['.'], ['0.5'], ['0.001'], ['8']])('%j is not 0%', (text) => {
    expect(isZeroRate(text)).toBe(false);
  });
});

describe('cleanTaxName (mirror of TaxRules.CleanName)', () => {
  it('turns curly single quotes into straight ones, trims and joins whitespace', () => {
    expect(cleanTaxName('  Ann’s   ‘city’ tax ')).toBe("Ann's 'city' tax");
  });
});

describe('taxRateErrors', () => {
  it.each([[''], ['.']])('asks for a rate when it is %j', (text) => {
    expect(taxRateErrors(text)).toEqual([
      {
        kind: TAX_ERROR.taxRateRequired,
        message: ERROR_MESSAGES[ApiProblemDetailsCode.Profile_tax_rate_required],
      },
    ]);
    expect(taxRateErrors(text)[0].message).toBe('Add a tax rate.');
  });

  it.each([['0'], ['8.5'], ['100']])('has no error for %j', (text) => {
    expect(taxRateErrors(text)).toEqual([]);
  });
});

describe('taxNameErrors', () => {
  it.each([['0'], ['0.000'], [''], ['.']])(
    'checks nothing when the rate is %j (the name is not sent)',
    (rate) => {
      expect(taxNameErrors('', rate)).toEqual([]);
      expect(taxNameErrors('Tax 1', rate)).toEqual([]);
    },
  );

  it.each([[''], ['   ']])(
    'asks for a name when the rate is above 0 and the name is %j',
    (name) => {
      expect(taxNameErrors(name, '8.5')).toEqual([
        {
          kind: TAX_ERROR.taxNameRequired,
          message: ERROR_MESSAGES[ApiProblemDetailsCode.Profile_tax_name_required],
        },
      ]);
      expect(taxNameErrors(name, '8.5')[0].message).toBe('Add a tax name.');
    },
  );

  it.each([
    ['Sales tax'],
    ['SALES TAX'],
    ["Ann's tax"],
    ['Ann’s tax'],
    ['City & County tax'],
    ['State/local (NY), tax - St.'],
    ['a'.repeat(TAX_NAME_MAX_LENGTH)],
  ])('accepts %j', (name) => {
    expect(taxNameErrors(name, '8.5')).toEqual([]);
  });

  it.each([
    ['Tax 1', 'a digit'],
    ['Tax!', 'an exclamation mark'],
    ['Taxé', 'a letter with an accent'],
    ['Tax 🧾', 'an emoji'],
    ['"Tax"', 'a double quote'],
    ['Tax_1', 'an underscore'],
    ['Податок', 'Cyrillic letters'],
  ])('refuses %j (%s)', (name) => {
    expect(taxNameErrors(name, '8.5')).toEqual([
      {
        kind: TAX_ERROR.taxNameInvalid,
        message: ERROR_MESSAGES[ApiProblemDetailsCode.Profile_tax_name_invalid],
      },
    ]);
  });

  it.each([
    ['a'.repeat(TAX_NAME_MAX_LENGTH + 1), '31 letters'],
    [`${'a'.repeat(TAX_NAME_MAX_LENGTH + 1)} 1`, '31 letters and a digit: the length goes first'],
  ])('says %j is too long (%s)', (name) => {
    expect(taxNameErrors(name, '8.5')).toEqual([
      {
        kind: TAX_ERROR.taxNameTooLong,
        message: ERROR_MESSAGES[ApiProblemDetailsCode.Profile_too_long],
      },
    ]);
    expect(taxNameErrors(name, '8.5')[0].message).toBe('This is too long. Please shorten it.');
  });

  it('counts the length after cleaning, as the server does', () => {
    expect(taxNameErrors(`  ${'a'.repeat(15)}    ${'a'.repeat(14)}  `, '8.5')).toEqual([]);
  });

  it('checks no length at 0%', () => {
    expect(taxNameErrors('a'.repeat(TAX_NAME_MAX_LENGTH + 1), '0')).toEqual([]);
  });

  it('uses the agreed text for a wrong character', () => {
    expect(taxNameErrors('Tax 1', '8.5')[0].message).toBe(
      "Use only letters, spaces and - . , ' & / ( ).",
    );
  });
});
