using System.Text;

using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;

namespace ServiceProvider.Domain.Jobs;

/// <summary>
/// The limits of a Job and its Visits (Story 3.1, Design Note 3.1-T1a/T1b). The Application validator turns a broken
/// rule into a field error code; <see cref="Job.Create"/> guards the same rules by throwing. The address keeps the
/// Customer address rules: <see cref="CustomerRules.CleanText"/>, up to <see cref="AddressMaxLength"/> and
/// <see cref="CustomerRules.IsValidAddressText"/>. An end time earlier than the start time means the next day, and a Visit
/// is locked once its day and its end have both passed (<see cref="IsVisitLocked"/>): it can then be neither created with a
/// Job, added, changed nor removed.
/// </summary>
public static class JobRules
{
    /// <summary>The longest description, counted after <see cref="CleanText"/>.</summary>
    public const int DescriptionMaxLength = 100;

    /// <summary>The longest Visit purpose, counted after <see cref="CleanText"/>.</summary>
    public const int PurposeMaxLength = 100;

    /// <summary>The longest address, counted after <see cref="CustomerRules.CleanText"/>: the Customer Address limit.</summary>
    public const int AddressMaxLength = CustomerRules.AddressMaxLength;

    /// <summary>The fewest Visits a Job can have.</summary>
    public const int MinVisits = 1;

    /// <summary>The most Visits a Job can have.</summary>
    public const int MaxVisits = 5;

    // CR, LF, next line (U+0085), line separator (U+2028) and paragraph separator (U+2029): the same set as the Item
    // name (Design Note 3.1-T1b, decision D1).
    private static readonly char[] LineBreaks = ['\r', '\n', '\x0085', '\x2028', '\x2029'];

    /// <summary>
    /// The one lock rule (Story 3.6, review of 3.6-T1): whether a Job in this status is locked, so its Visits cannot be
    /// changed and the Job cannot be edited or deleted. Every status but Active is locked, so a status added later is locked
    /// until this rule says otherwise. Used by every guard of <see cref="Job"/> that refuses a locked Job; each guard still
    /// picks its own code.
    /// </summary>
    public static bool IsLocked(JobStatus status) => status != JobStatus.Active;

    /// <summary>
    /// The one delete guard (Story 3.6, Design Note 3.6-T1, decision C1): whether a Job in this status can be deleted. Only
    /// a Job that is not locked (<see cref="IsLocked"/>) can, and its Estimate, if it has one, must be a Draft (Story 4.1):
    /// a Draft goes with its Job, one the Customer has answered never does; so does a Pending Invoice, any other never (Story 5.1). Used by
    /// <see cref="Job.GuardDelete"/> and by the read of a Job (<c>canBeDeleted</c>).
    /// </summary>
    /// <param name="status">The Job's status.</param>
    /// <param name="estimateStatus">The status of the Job's Estimate; null when it has none.</param>
    /// <param name="invoiceStatus">The status of the Job's Invoice; null when it has none.</param>
    public static bool CanBeDeleted(JobStatus status, EstimateStatus? estimateStatus, InvoiceStatus? invoiceStatus = null) =>
        !IsLocked(status)
        && (estimateStatus is null or EstimateStatus.Draft)
        // A Pending Invoice goes with its Job too (Design Note 5.1-T1, decision 3); a Paid, Rejected or Canceled one never does.
        && (invoiceStatus is null or InvoiceStatus.Pending);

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
    /// Today in the Provider's time zone (Design Note 3.1-T1b, decision E2): the day a new Job is created on.
    /// </summary>
    /// <param name="utcNow">The current time, with a zero offset.</param>
    /// <param name="timeZoneId">An IANA time zone, e.g. <c>America/Chicago</c>; any zone the server knows.</param>
    /// <exception cref="ArgumentException">The time is not UTC, or the time zone is empty or unknown.</exception>
    public static DateOnly TodayIn(DateTimeOffset utcNow, string timeZoneId) => DateOnly.FromDateTime(NowIn(utcNow, timeZoneId));

    /// <summary>
    /// The local date and time now in the Provider's time zone (Design Note 3.3-T1b, decision D1): what
    /// <see cref="IsVisitLocked"/> compares a Visit with. The answer never goes back: when daylight saving time ends, the
    /// wall clock repeats an hour (e.g. 1:00 to 1:59 AM in Chicago), and during the first pass of that hour this returns the
    /// wall time one tick before the repeated hour begins, so a Visit ending in it locks once, at its second occurrence.
    /// </summary>
    /// <param name="utcNow">The current time, with a zero offset.</param>
    /// <param name="timeZoneId">An IANA time zone, e.g. <c>America/Chicago</c>; any zone the server knows.</param>
    /// <returns>The wall-clock time in that zone, with <see cref="DateTimeKind.Unspecified"/>.</returns>
    /// <exception cref="ArgumentException">The time is not UTC, or the time zone is empty or unknown.</exception>
    public static DateTime NowIn(DateTimeOffset utcNow, string timeZoneId)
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

        var local = TimeZoneInfo.ConvertTime(utcNow, zone);
        if (zone.IsAmbiguousTime(utcNow))
        {
            var offsets = zone.GetAmbiguousTimeOffsets(utcNow);
            var larger = offsets.Max();
            var smaller = offsets.Min();
            if (local.Offset == larger && RepeatStart(zone, utcNow, larger, smaller) is { } repeatStart)
            {
                return repeatStart.AddTicks(-1);
            }
        }

        return DateTime.SpecifyKind(local.DateTime, DateTimeKind.Unspecified);
    }

    // The wall time the repeated hour begins at: the first instant T after utcNow with the smaller offset, as wall time
    // T + smaller. Found by a binary search on the offset, so a shift of any length works; null if the offset does not
    // change within (utcNow, utcNow + (larger - smaller)].
    private static DateTime? RepeatStart(TimeZoneInfo zone, DateTimeOffset utcNow, TimeSpan larger, TimeSpan smaller)
    {
        var low = utcNow;
        var high = utcNow + (larger - smaller);
        if (zone.GetUtcOffset(high) != smaller)
        {
            return null;
        }

        while (high - low > TimeSpan.FromTicks(1))
        {
            var middle = low + ((high - low) / 2);
            if (zone.GetUtcOffset(middle) == smaller)
            {
                high = middle;
            }
            else
            {
                low = middle;
            }
        }

        return DateTime.SpecifyKind(high.UtcDateTime + smaller, DateTimeKind.Unspecified);
    }

    /// <summary>
    /// Whether a Visit is over and can no longer be added, changed or removed (Design Note 3.3-T1b, decision D1): once both
    /// its day and its end have passed. A Visit within one day locks at midnight after its day, so it stays editable after
    /// its end time on that day; a Visit that ends the next day (an end earlier than the start, e.g. 11:00 PM to 1:00 AM)
    /// locks at its end time on the next day. A Visit on <see cref="DateOnly.MaxValue"/> never locks.
    /// </summary>
    /// <param name="date">The day of the Visit.</param>
    /// <param name="startTime">The local start time.</param>
    /// <param name="endTime">The local end time; earlier than <paramref name="startTime"/> means the next day.</param>
    /// <param name="localNow">The local date and time now in the Provider's time zone (<see cref="NowIn"/>).</param>
    public static bool IsVisitLocked(DateOnly date, TimeOnly startTime, TimeOnly endTime, DateTime localNow)
    {
        // The last day the calendar has never ends.
        if (date == DateOnly.MaxValue)
        {
            return false;
        }

        var dayOver = date.AddDays(1).ToDateTime(TimeOnly.MinValue);
        var end = date.ToDateTime(endTime);
        if (endTime < startTime)
        {
            end = end.AddDays(1);
        }

        return localNow >= (end > dayOver ? end : dayOver);
    }
}