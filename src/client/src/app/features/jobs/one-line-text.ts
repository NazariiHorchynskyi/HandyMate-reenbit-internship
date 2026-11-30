// CR, LF, next line (U+0085), line separator (U+2028) and paragraph separator (U+2029): what ends a line.
const LINE_BREAKS = /\s*[\r\n\u{85}\u{2028}\u{2029}]+\s*/gu;

/**
 * A one-line text of the Jobs (the Job description, a Visit's Purpose): every line break (typed or pasted) becomes one
 * space, the ends are trimmed, and it is put in Unicode form C, as the server's `JobRules.CleanText` does, so its
 * length is counted as the server counts it.
 */
export function cleanOneLine(value: string): string {
  return value.replace(LINE_BREAKS, ' ').trim().normalize('NFC');
}

/** The same line, but not trimmed, for what is typed (a trailing space is part of typing the next word). */
export function oneLine(value: string): string {
  return value.replace(LINE_BREAKS, ' ');
}
