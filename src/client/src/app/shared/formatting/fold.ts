/**
 * Lower case without accents: "José" and "jose" are the same. Every search folds both the text and the names with it,
 * so case and accents never decide a match (Customer search 2.3-T4, item search 2.4-T2b).
 */
export function fold(value: string): string {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}
