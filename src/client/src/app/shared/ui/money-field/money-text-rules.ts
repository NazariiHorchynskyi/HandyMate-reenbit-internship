/** The largest amount the field takes (Story 2.4 §3.1). */
const MONEY_MAX = 999_999.99;

/** The thousands separator the field shows. Always US: "1,234.50", whatever the device's locale. */
export const MONEY_SEPARATOR = ',';

/** A text the field can hold while typing, without separators: digits, at most one point, at most 2 decimals. */
const MONEY_TEXT = /^\d*\.?\d{0,2}$/;

/** What a key, a paste, a drop or an autocorrection may put in: digits and decimal points only. */
const INSERTABLE = /^[\d.]*$/;

/** The text without separators: "1,234.5" → "1234.5". */
export function stripSeparators(text: string): string {
  return text.split(MONEY_SEPARATOR).join('');
}

/**
 * True for a text (without separators) the field can hold while typing: "", ".", "80.", "12.05", "999999.99".
 * False for anything with another character, a second point, a third decimal or above 999,999.99.
 */
export function isMoneyText(plain: string): boolean {
  if (!MONEY_TEXT.test(plain)) {
    return false;
  }
  return plain === '' || plain === '.' || Number(plain) <= MONEY_MAX;
}

/** True when the inserted text has only digits and decimal points, so "$", "," and letters are refused. */
export function isInsertable(inserted: string): boolean {
  return INSERTABLE.test(inserted);
}

/**
 * True when the change put in a single "," and nothing else: a decimal comma, taken as the decimal point. A phone whose
 * region uses a decimal comma has only "," on the decimal keypad (#292). Any other comma (a pasted "1,234.50", or the
 * field's own separators) is not this: the field shows "," as the thousands separator.
 */
export function isDecimalComma(inserted: string): boolean {
  return inserted === ',';
}

/** Drops zeros before another digit: "007" → "7", "00" → "0"; "0" and "0.5" stay. `dropped` counts what went. */
export function dropLeadingZeros(plain: string): { text: string; dropped: number } {
  const dropped = /^0+(?=\d)/.exec(plain)?.[0].length ?? 0;
  return { text: plain.slice(dropped), dropped };
}

/** Adds the separators to the whole-number part and keeps the rest as typed: "1234.5" → "1,234.5", "1234." → "1,234.". */
export function groupThousands(plain: string): string {
  const point = plain.indexOf('.');
  const whole = point === -1 ? plain : plain.slice(0, point);
  const rest = point === -1 ? '' : plain.slice(point);
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g, MONEY_SEPARATOR) + rest;
}

/** The amount a text (without separators) stands for; `null` for "" and for a lone ".". */
export function parseMoney(plain: string): number | null {
  return plain === '' || plain === '.' ? null : Number(plain);
}

/** An amount as the field shows it once the Provider has left it: 1234.5 → "1,234.50", 0 → "0.00". */
export function formatMoney(amount: number): string {
  return groupThousands(amount.toFixed(2));
}

/** How many digits and points stand before `position` in `text`; separators don't count. */
export function countBefore(text: string, position: number): number {
  return stripSeparators(text.slice(0, position)).length;
}

/** The position in `text` just after its first `count` digits and points; separators are stepped over. */
export function caretAfter(text: string, count: number): number {
  let position = 0;
  let seen = 0;
  while (position < text.length && seen < count) {
    if (text[position] !== MONEY_SEPARATOR) {
      seen++;
    }
    position++;
  }
  return position;
}

/** The part of `next` that `previous` didn't have: the two texts without their common start and end. */
export function insertedText(previous: string, next: string): string {
  let start = 0;
  while (start < previous.length && start < next.length && previous[start] === next[start]) {
    start++;
  }
  let end = 0;
  while (
    end < previous.length - start &&
    end < next.length - start &&
    previous[previous.length - 1 - end] === next[next.length - 1 - end]
  ) {
    end++;
  }
  return next.slice(start, next.length - end);
}
