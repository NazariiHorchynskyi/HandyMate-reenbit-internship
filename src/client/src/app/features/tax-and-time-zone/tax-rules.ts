import { ValidationError, schema, validate } from '@angular/forms/signals';
import { errorMessageFor } from '../../api/error-messages';
import { ApiProblemDetailsCode } from '../../api/generated/api-client';

/** Mirrors `TaxRules.NameMaxLength` on the server. */
export const TAX_NAME_MAX_LENGTH = 30;

/** Mirrors `TaxRules.MaxRate` (percent, included). */
export const TAX_RATE_MAX = 100;

/** Mirrors `TaxRules.RateMaxDecimalPlaces`. */
export const TAX_RATE_MAX_DECIMALS = 3;

/** The P-23 form's model: what the user types. The rate stays text, as typed; a number is made only to send it. */
export interface TaxAndTimeZoneModel {
  taxName: string;
  taxRate: string;
  timeZoneId: string;
}

/** The `kind` of each error on the P-23 fields. A `server` error carries the text the server returned for the field. */
export const TAX_ERROR = {
  taxNameRequired: 'taxNameRequired',
  taxNameTooLong: 'taxNameTooLong',
  taxNameInvalid: 'taxNameInvalid',
  taxRateRequired: 'taxRateRequired',
  server: 'server',
} as const;

// ASCII digits (no `u` flag), one dot, at most 3 digits after it. Empty and a lone dot pass: the user is clearing the
// field or starting ".5".
const RATE_TEXT = new RegExp(`^\\d*(\\.\\d{0,${TAX_RATE_MAX_DECIMALS}})?$`);

/**
 * Whether the rate field may hold `text` (Design Note 1.8-T2, 4.3): digits and one `.`, up to 3 decimals, at most 100.
 * Anything else is ignored by the field, so the user never sees an error for it.
 */
export function isRateText(text: string): boolean {
  return RATE_TEXT.test(text) && (!/\d/.test(text) || Number(text) <= TAX_RATE_MAX);
}

/**
 * The rate without extra zeros, by string operations only (no floating point): `8.500` → `8.5`, `08` → `8`,
 * `8.` → `8`, `.5` → `0.5`, `.` → empty. Expects a text that passes `isRateText`; other text is returned as is.
 */
export function normalizeRate(text: string): string {
  if (!isRateText(text)) {
    return text;
  }
  const [whole = '', decimals = ''] = text.split('.');
  const trimmedDecimals = decimals.replace(/0+$/, '');
  const trimmedWhole = whole.replace(/^0+/, '');
  if (trimmedWhole === '' && trimmedDecimals === '') {
    // "0", "000", "0.00" are 0; "" and "." stay empty.
    return /\d/.test(text) ? '0' : '';
  }
  const shownWhole = trimmedWhole === '' ? '0' : trimmedWhole;
  return trimmedDecimals === '' ? shownWhole : `${shownWhole}.${trimmedDecimals}`;
}

/** The rate to send, parsed from the typed text (never computed: 1.8-T1 risk 6); null when there is none. */
export function rateValue(text: string): number | null {
  const normalized = normalizeRate(text);
  return normalized === '' || !isRateText(normalized) ? null : Number(normalized);
}

/** At 0% there is no tax: the name is disabled, shown empty and sent as null. */
export function isZeroRate(text: string): boolean {
  return rateValue(text) === 0;
}

/** The text the rate field shows for a rate the server returned: 8.5 → "8.5", 8.875 → "8.875", 0 → "0". */
export function rateTextOf(rate: number): string {
  return normalizeRate(String(rate));
}

/**
 * The name as the server checks it (`TaxRules.CleanName`): curly single quotes become `'`, the ends are trimmed and
 * every run of whitespace becomes one space.
 */
export function cleanTaxName(value: string): string {
  return value.replace(/[‘’]/g, "'").trim().replace(/\s+/g, ' ');
}

// Mirrors `TaxRules.IsValidNameText`: Latin letters and ` -.,'&/()`.
const TAX_NAME_TEXT = /^[A-Za-z \-.,'&/()]*$/;

/** The rate's error, or an empty list when there is a rate. Its range is kept by the field itself. */
export function taxRateErrors(text: string): ValidationError.WithoutFieldTree[] {
  return rateValue(text) === null
    ? [
        {
          kind: TAX_ERROR.taxRateRequired,
          message: errorMessageFor(ApiProblemDetailsCode.Profile_tax_rate_required),
        },
      ]
    : [];
}

/**
 * The name's error, or an empty list when it is valid. Checked only when the rate is above 0: at 0% (or with no rate
 * yet) the name is not sent. The texts are those of the server codes. One error at a time, in the server's order:
 * required, then the length (counted after `cleanTaxName`), then the characters. The length is checked here, not with
 * `maxLength`, so the input gets no `maxlength` and a longer name is kept as typed or pasted (bug #197).
 */
export function taxNameErrors(value: string, rateText: string): ValidationError.WithoutFieldTree[] {
  const rate = rateValue(rateText);
  if (rate === null || rate === 0) {
    return [];
  }
  const name = cleanTaxName(value);
  if (name.length === 0) {
    return [
      {
        kind: TAX_ERROR.taxNameRequired,
        message: errorMessageFor(ApiProblemDetailsCode.Profile_tax_name_required),
      },
    ];
  }
  if (name.length > TAX_NAME_MAX_LENGTH) {
    return [
      {
        kind: TAX_ERROR.taxNameTooLong,
        message: errorMessageFor(ApiProblemDetailsCode.Profile_too_long),
      },
    ];
  }
  if (!TAX_NAME_TEXT.test(name)) {
    return [
      {
        kind: TAX_ERROR.taxNameInvalid,
        message: errorMessageFor(ApiProblemDetailsCode.Profile_tax_name_invalid),
      },
    ];
  }
  return [];
}

/** The client rules of the P-23 form (mirror of the server rules), as a Signal Forms schema. */
export const taxAndTimeZoneSchema = schema<TaxAndTimeZoneModel>((path) => {
  validate(path.taxName, ({ value, valueOf }) => taxNameErrors(value(), valueOf(path.taxRate)));
  validate(path.taxRate, ({ value }) => taxRateErrors(value()));
});
