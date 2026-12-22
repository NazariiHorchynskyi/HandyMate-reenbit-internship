namespace ServiceProvider.Domain.Providers;

/// <summary>
/// The time zones a Provider can pick (Story 1.8, Design Note 1.8-T1, decision D): the US time zones, as IANA ids. The
/// product is US only, so a fixed list is checked instead of the time zone data of the server. The client keeps the same
/// list with its labels.
/// </summary>
public static class TimeZoneRules
{
    /// <summary>
    /// The 11 US time zones: Atlantic (Puerto Rico, US Virgin Islands), Eastern, Central, Mountain, Mountain without daylight
    /// saving (Arizona), Pacific, Alaska, Hawaii-Aleutian with daylight saving (Aleutian Islands), Hawaii, Samoa and
    /// Chamorro (Guam, Northern Mariana Islands).
    /// Keep equal to <c>US_TIME_ZONES</c> in <c>src/client/src/app/shared/time/us-time-zones.ts</c> (the
    /// client's select with the labels; the order may differ).
    /// </summary>
    public static IReadOnlyList<string> SupportedIds { get; } =
    [
        "America/Puerto_Rico",
        "America/New_York",
        "America/Chicago",
        "America/Denver",
        "America/Phoenix",
        "America/Los_Angeles",
        "America/Anchorage",
        "America/Adak",
        "Pacific/Honolulu",
        "Pacific/Pago_Pago",
        "Pacific/Guam",
    ];

    // A fixed year keeps the rule free of the clock. Keep equal to OFFSETS_YEAR in the client's us-time-zones.ts.
    private const int OffsetsYear = 2026;

    // The 11 zones have 11 different pairs, so a match is never ambiguous.
    private static readonly Lazy<Dictionary<(TimeSpan January, TimeSpan July), string>> SupportedByOffsets =
        new(BuildSupportedByOffsets);

    /// <summary>
    /// The supported zone for an IANA id, the ends trimmed: a listed id (compared exactly) is itself, and any other zone is the
    /// listed one with the same UTC offsets in January and in July. So the other names phones in the US report are found too:
    /// <c>America/Detroit</c> is Eastern, <c>America/Boise</c> is Mountain. A zone outside the US with the offsets of a US one
    /// (<c>America/Toronto</c>) is found as well, which is accepted.
    /// Keep equal to <c>matchTimeZone</c> in <c>src/client/src/app/shared/time/us-time-zones.ts</c>.
    /// </summary>
    /// <returns>The id from <see cref="SupportedIds"/>, e.g. <c>America/Chicago</c>; null when it is missing, unknown, not an IANA id or matches no US zone.</returns>
    public static string? Find(string? value)
    {
        var trimmed = value?.Trim();
        if (string.IsNullOrEmpty(trimmed))
        {
            return null;
        }

        if (SupportedIds.FirstOrDefault(id => string.Equals(id, trimmed, StringComparison.Ordinal)) is { } listed)
        {
            return listed;
        }

        return FindIanaZone(trimmed) is { } zone ? SupportedByOffsets.Value.GetValueOrDefault(OffsetsOf(zone)) : null;
    }

    private static TimeZoneInfo? FindIanaZone(string id)
    {
        // Succeeds only for IANA ids (on Windows and Linux), so "Eastern Standard Time" is not a zone here.
        if (!TimeZoneInfo.TryConvertIanaIdToWindowsId(id, out var windowsId))
        {
            return null;
        }

        if (TimeZoneInfo.TryFindSystemTimeZoneById(id, out var zone))
        {
            return zone;
        }

        // The time zone data of some Linux systems lacks the old names, such as "US/Central": go by the zone's current name.
        return TimeZoneInfo.TryConvertWindowsIdToIanaId(windowsId, "US", out var currentId)
            && TimeZoneInfo.TryFindSystemTimeZoneById(currentId, out zone)
                ? zone
                : null;
    }

    // Tolerant: sign-up must not fail when the server's time zone data lacks a zone, so such a zone is only not matched.
    private static Dictionary<(TimeSpan January, TimeSpan July), string> BuildSupportedByOffsets()
    {
        var byOffsets = new Dictionary<(TimeSpan January, TimeSpan July), string>();
        foreach (var id in SupportedIds)
        {
            if (TimeZoneInfo.TryFindSystemTimeZoneById(id, out var zone))
            {
                byOffsets.TryAdd(OffsetsOf(zone), id);
            }
        }

        return byOffsets;
    }

    private static (TimeSpan January, TimeSpan July) OffsetsOf(TimeZoneInfo zone) => (OffsetIn(zone, 1), OffsetIn(zone, 7));

    private static TimeSpan OffsetIn(TimeZoneInfo zone, int month) =>
        zone.GetUtcOffset(new DateTimeOffset(OffsetsYear, month, 15, 12, 0, 0, TimeSpan.Zero));
}