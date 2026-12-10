import { formatDate } from '../formatting/formatting';

/**
 * "MM/DD/YYYY" of a link's `expiresAt` in `timeZone` (the Provider's), or in the browser's zone when there is none or
 * the browser doesn't know it; `null` when there is no valid moment. The "The link works until …" line of the
 * Estimate and Invoice screens (Design Note 5.3-T2, decision 1).
 */
export function worksUntilOf(
  expiresAt: string | undefined,
  timeZone: string | undefined,
): string | null {
  if (!expiresAt) {
    return null;
  }
  const instant = new Date(expiresAt);
  if (Number.isNaN(instant.getTime())) {
    return null;
  }
  try {
    return formatDate(instant, timeZone);
  } catch {
    return formatDate(instant);
  }
}
