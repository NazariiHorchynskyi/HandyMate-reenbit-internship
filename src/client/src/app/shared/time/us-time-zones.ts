/** A time zone the Provider can pick on P-23: its IANA id and the label shown in the select. */
export interface UsTimeZone {
  readonly id: string;
  readonly label: string;
}

/**
 * The 11 US time zones of the Time zone select, in the order shown (the mainland from east to west, then Alaska,
 * Hawaii and the territories; Design Note 1.8-T2, 4.5).
 *
 * Keep equal to `TimeZoneRules.SupportedIds` in
 * `src/server/ServiceProvider.Domain/Providers/TimeZoneRules.cs`: a zone offered here but missing there makes Save
 * fail with `profile.time_zone_invalid`. The order may differ.
 */
export const US_TIME_ZONES: readonly UsTimeZone[] = [
  { id: 'America/New_York', label: 'Eastern Time (ET)' },
  { id: 'America/Chicago', label: 'Central Time (CT)' },
  { id: 'America/Denver', label: 'Mountain Time (MT)' },
  { id: 'America/Phoenix', label: 'Arizona Time (MST, no daylight saving)' },
  { id: 'America/Los_Angeles', label: 'Pacific Time (PT)' },
  { id: 'America/Anchorage', label: 'Alaska Time (AKT)' },
  { id: 'Pacific/Honolulu', label: 'Hawaii Time (HST)' },
  { id: 'America/Adak', label: 'Aleutian Time (HST, daylight saving)' },
  { id: 'America/Puerto_Rico', label: 'Atlantic Time (AST, Puerto Rico)' },
  { id: 'Pacific/Pago_Pago', label: 'Samoa Time (SST)' },
  { id: 'Pacific/Guam', label: 'Chamorro Time (ChST, Guam)' },
];

/** The year whose offsets are compared. Keep equal to `OffsetsYear` of `TimeZoneRules` on the server. */
const OFFSETS_YEAR = 2026;

/** Eastern Time: the first option, and the zone shown for a stored zone outside the US. */
export const DEFAULT_TIME_ZONE_ID = 'America/New_York';

/** The zone the select shows for a stored zone; `defaulted` when it is Eastern only because nothing matched. */
export interface TimeZoneMatch {
  readonly id: string;
  readonly defaulted: boolean;
}

/**
 * The listed zone to preselect for the stored `timeZoneId` (Design Note 1.8-T2, 4.5):
 * - a listed id (the ends trimmed, compared exactly, as `TimeZoneRules.Find`) is itself;
 * - another zone with the same UTC offsets on 15 January and 15 July of 2026 as a listed one is that zone, so the
 *   US aliases browsers report (`America/Boise` → Mountain, `America/Detroit` → Eastern) show no banner;
 * - anything else (a zone outside the US such as `Europe/Kyiv`, or an id this browser does not know) is Eastern,
 *   with `defaulted`.
 *
 * The 11 listed zones have 11 different pairs, so a match is never ambiguous.
 */
export function matchTimeZone(timeZoneId: string): TimeZoneMatch {
  const trimmed = timeZoneId.trim();
  if (US_TIME_ZONES.some((zone) => zone.id === trimmed)) {
    return { id: trimmed, defaulted: false };
  }

  const offsets = offsetPairOf(trimmed, OFFSETS_YEAR);
  const match =
    offsets === null
      ? undefined
      : US_TIME_ZONES.find((zone) => offsetPairOf(zone.id, OFFSETS_YEAR) === offsets);
  return match ? { id: match.id, defaulted: false } : { id: DEFAULT_TIME_ZONE_ID, defaulted: true };
}

/**
 * The zone's UTC offsets at noon UTC on 15 January and 15 July of `year`, such as `GMT-07:00|GMT-06:00`;
 * null when the browser does not know the zone.
 */
export function offsetPairOf(timeZoneId: string, year: number): string | null {
  if (timeZoneId.length === 0) {
    return null;
  }
  try {
    const format = new Intl.DateTimeFormat('en-US', {
      timeZone: timeZoneId,
      timeZoneName: 'longOffset',
    });
    const offsetOn = (month: number): string =>
      format
        .formatToParts(new Date(Date.UTC(year, month, 15, 12)))
        .find((part) => part.type === 'timeZoneName')?.value ?? '';
    return `${offsetOn(0)}|${offsetOn(6)}`;
  } catch {
    // RangeError: an id this browser's time zone data does not have.
    return null;
  }
}
