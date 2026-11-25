using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Domain.Tests.Jobs;

/// <summary>The local time now and the Visit lock (Story 3.3, Design Note 3.3-T1b, decision D1).</summary>
public sealed class JobRulesTests
{
    private const string Chicago = "America/Chicago";

    [Fact]
    public void NowIn_is_the_wall_time_in_the_Providers_time_zone()
    {
        Assert.Equal(new DateTime(2026, 11, 25, 0, 30, 0), JobRules.NowIn(Utc(2026, 11, 25, 6, 30), Chicago));
    }

    // Daylight saving time ends in Chicago on 1 Nov 2026 at 2:00 AM CDT (07:00 UTC): the wall clock repeats 1:00 to 1:59 AM.
    [Theory]
    [InlineData(5, 59, "2026-11-01T00:59:00.0000000")]
    [InlineData(6, 30, "2026-11-01T00:59:59.9999999")]
    [InlineData(7, 30, "2026-11-01T01:30:00.0000000")]
    public void NowIn_never_goes_back_when_daylight_saving_time_ends(int utcHour, int utcMinute, string expected)
    {
        Assert.Equal(DateTime.Parse(expected, System.Globalization.CultureInfo.InvariantCulture), JobRules.NowIn(Utc(2026, 11, 1, utcHour, utcMinute), Chicago));
    }

    [Fact]
    public void A_Visit_ending_in_the_repeated_hour_locks_once_at_its_second_occurrence()
    {
        var date = new DateOnly(2026, 10, 31);
        var start = new TimeOnly(23, 0);
        var end = new TimeOnly(1, 30);

        Assert.False(JobRules.IsVisitLocked(date, start, end, JobRules.NowIn(Utc(2026, 11, 1, 6, 45), Chicago)));
        Assert.True(JobRules.IsVisitLocked(date, start, end, JobRules.NowIn(Utc(2026, 11, 1, 7, 30), Chicago)));
    }

    [Fact]
    public void A_Visit_on_the_last_calendar_day_is_never_locked()
    {
        Assert.False(JobRules.IsVisitLocked(DateOnly.MaxValue, new TimeOnly(23, 0), new TimeOnly(1, 0), DateTime.MaxValue));
        Assert.False(JobRules.IsVisitLocked(DateOnly.MaxValue, new TimeOnly(9, 0), new TimeOnly(10, 0), DateTime.MaxValue));
    }

    private static DateTimeOffset Utc(int year, int month, int day, int hour, int minute) =>
        new(year, month, day, hour, minute, 0, TimeSpan.Zero);
}