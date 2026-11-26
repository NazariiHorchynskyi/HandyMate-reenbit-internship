using System.Text;

using ServiceProvider.Domain.Customers;

namespace ServiceProvider.Domain.Jobs;

/// <summary>
/// The limits of a Job and its Visits (Story 3.1, Design Note 3.1-T1a/T1b). The Application validator turns a broken
/// rule into a field error code; <see cref="Job.Create"/> guards the same rules by throwing. The address keeps the
/// Customer address rules: <see cref="CustomerRules.CleanText"/>, up to <see cref="AddressMaxLength"/> and
/// <see cref="CustomerRules.IsValidAddressText"/>. A Visit date is never before today in the Provider's time zone
/// (<see cref="TodayIn"/>), and an end time earlier than the start time means the next day.
/// </summary>
public static class JobRules
{
    /// <summary>The longest description, counted after <see cref="CleanText"/>.</summary>
    public const int DescriptionMaxLength = 100;

    /// <summary>The longest Visit purpose, counted after <see cref="CleanText"/>.</summary>
    public const int PurposeMaxLength = 100;

    /// <summary>The longest address, counted after <see cref="CustomerRules.CleanText"/>: the Customer Address limit.</summary>
    public const int AddressMaxLength = CustomerRules.AddressMaxLength;

    /// <summary>The fewest Visits a new Job can have.</summary>
    public const int MinVisits = 1;

    /// <summary>The most Visits a new Job can have.</summary>
    public const int MaxVisits = 5;

    /// <summary>The longest Visit in hours (<see cref="VisitLength"/>); 9:00 AM to 8:00 AM is the longest from 9:00 AM.</summary>
    public const int MaxVisitHours = 23;

    // CR, LF, next line (U+0085), line separator (U+2028) and paragraph separator (U+2029): the same set as the Item
    // name (Design Note 3.1-T1b, decision D1).
    private static readonly char[] LineBreaks = ['\r', '\n', '\x0085', '\x2028', '\x2029'];

    /// <summary>Trims a description or a Visit purpose and puts it in Unicode form C; spaces inside are kept.</summary>
    /// <returns>The cleaned text; null when nothing is left.</returns>
    public static string? CleanText(string? value)
    {
        var trimmed = value?.Trim();
        return string.IsNullOrEmpty(trimmed) ? null : trimmed.Normalize(NormalizationForm.FormC);
    }

    /// <summary>Whether the text has no line break (<c>\r</c>, <c>\n</c>, U+0085, U+2028, U+2029).</summary>
    public static bool IsSingleLine(string text)
    {
        ArgumentNullException.ThrowIfNull(text);

        return text.AsSpan().IndexOfAny(LineBreaks) < 0;
    }

    /// <summary>
    /// How long a Visit lasts: the end minus the start, plus 24 hours when the end is earlier than the start (it is then
    /// the next day). Zero when the end equals the start.
    /// </summary>
    public static TimeSpan VisitLength(TimeOnly startTime, TimeOnly endTime)
    {
        var length = endTime.ToTimeSpan() - startTime.ToTimeSpan();
        return length < TimeSpan.Zero ? length + TimeSpan.FromDays(1) : length;
    }

    /// <summary>
    /// Today in the Provider's time zone (Design Note 3.1-T1b, decision E2): the day a new Job is created on and the
    /// first day a Visit can be on.
    /// </summary>
    /// <param name="utcNow">The current time, with a zero offset.</param>
    /// <param name="timeZoneId">An IANA time zone, e.g. <c>America/Chicago</c>; any zone the server knows.</param>
    /// <exception cref="ArgumentException">The time is not UTC, or the time zone is empty or unknown.</exception>
    public static DateOnly TodayIn(DateTimeOffset utcNow, string timeZoneId)
    {
        if (utcNow.Offset != TimeSpan.Zero)
        {
            throw new ArgumentException("Time must be in UTC.", nameof(utcNow));
        }

        if (string.IsNullOrWhiteSpace(timeZoneId))
        {
            throw new ArgumentException("Time zone is required.", nameof(timeZoneId));
        }

        TimeZoneInfo zone;
        try
        {
            zone = TimeZoneInfo.FindSystemTimeZoneById(timeZoneId);
        }
        catch (Exception exception) when (exception is TimeZoneNotFoundException or InvalidTimeZoneException)
        {
            throw new ArgumentException($"Time zone '{timeZoneId}' is not known.", nameof(timeZoneId), exception);
        }

        return DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(utcNow, zone).DateTime);
    }
}