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
    /// Keep equal to <c>US_TIME_ZONES</c> in <c>src/client/src/app/features/tax-and-time-zone/us-time-zones.ts</c> (the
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

    /// <summary>
    /// The supported id that <paramref name="value"/> names, compared exactly (ordinal) after trimming the ends.
    /// </summary>
    /// <returns>The id from <see cref="SupportedIds"/>, e.g. <c>America/Chicago</c>; null when it is missing or not on the list.</returns>
    public static string? Find(string? value)
    {
        var trimmed = value?.Trim();
        return trimmed is null ? null : SupportedIds.FirstOrDefault(id => string.Equals(id, trimmed, StringComparison.Ordinal));
    }
}