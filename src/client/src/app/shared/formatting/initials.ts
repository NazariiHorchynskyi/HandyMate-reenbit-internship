/**
 * The monogram for a business without a logo: the first letter of its first two words, in capitals ("Frank's
 * Heating & Air" is "FH"). Words without a letter or digit, such as "&", are skipped. Empty when there is no name.
 */
export function initialsOf(name: string | null | undefined): string {
  const words = (name ?? '').split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word));
  return words
    .slice(0, 2)
    .map((word) => /[\p{L}\p{N}]/u.exec(word)?.[0] ?? '')
    .join('')
    .toUpperCase();
}
