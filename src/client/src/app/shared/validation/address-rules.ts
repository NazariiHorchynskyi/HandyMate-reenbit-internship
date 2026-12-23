/**
 * The Address rules the Customer form and the New job form share (they mirror the server): a typed Address is cleaned
 * with `cleanAddress` (`contact-rules.ts`), is at most `CUSTOMER_ADDRESS_MAX_LENGTH` characters long after that, and has only letters
 * (any language), digits, spaces and the signs `. , ' " & / ( ) ! - # : ;` (`ADDRESS_PATTERN`).
 */

/** Mirrors `CustomerRules` of the server (Design Note 2.1-T2): the longest Address of a Customer or a Job. */
export const CUSTOMER_ADDRESS_MAX_LENGTH = 250;

// `char.IsLetter` of .NET is the Unicode letter categories, `\p{L}`; an accent that did not combine into its letter is
// a mark, `\p{M}`. The server allows the digits 0-9 only. An empty text is valid (the rule of a block that is there).
export const ADDRESS_PATTERN = /^[\p{L}\p{M}0-9 .,'"&/()!#:;-]*$/u;
