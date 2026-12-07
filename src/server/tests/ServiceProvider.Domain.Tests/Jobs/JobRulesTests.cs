using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Domain.Tests.Jobs;

/// <summary>
/// The local time now and the Visit lock (Story 3.3, Design Note 3.3-T1b, decision D1), and the one delete guard (Story 3.6,
/// Design Note 3.6-T1, decision C1).
/// </summary>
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

    [Theory]
    [InlineData(JobStatus.Active, true)]
    [InlineData(JobStatus.Canceled, false)]
    [InlineData(JobStatus.Completed, false)]
    public void Only_an_Active_Job_can_be_deleted(JobStatus status, bool expected)
    {
        Assert.Equal(expected, JobRules.CanBeDeleted(status, null));
    }

    // Story 4.1 with 3.6: a Draft Estimate goes with its Job; one the Customer has answered keeps the Job.
    [Theory]
    [InlineData(JobStatus.Active, null, true)]
    [InlineData(JobStatus.Active, EstimateStatus.Draft, true)]
    [InlineData(JobStatus.Active, EstimateStatus.Approved, false)]
    [InlineData(JobStatus.Active, EstimateStatus.NotApproved, false)]
    [InlineData(JobStatus.Active, EstimateStatus.Canceled, false)]
    [InlineData(JobStatus.Canceled, EstimateStatus.Draft, false)]
    [InlineData(JobStatus.Completed, EstimateStatus.Draft, false)]
    public void An_Active_Job_can_be_deleted_only_with_no_Estimate_or_a_Draft_one(JobStatus status, EstimateStatus? estimate, bool expected)
    {
        Assert.Equal(expected, JobRules.CanBeDeleted(status, estimate));
    }

    // Story 5.1 with 3.6 (Design Note 5.1-T1, decision 3): a Pending Invoice goes with its Job, as a Draft Estimate does.
    [Theory]
    [InlineData(JobStatus.Active, null, InvoiceStatus.Pending, true)]
    [InlineData(JobStatus.Active, EstimateStatus.Draft, InvoiceStatus.Pending, true)]
    [InlineData(JobStatus.Active, EstimateStatus.Draft, InvoiceStatus.Rejected, false)]
    [InlineData(JobStatus.Active, EstimateStatus.Draft, InvoiceStatus.Paid, false)]
    [InlineData(JobStatus.Active, EstimateStatus.Draft, InvoiceStatus.Canceled, false)]
    [InlineData(JobStatus.Active, EstimateStatus.Approved, InvoiceStatus.Pending, false)]
    [InlineData(JobStatus.Canceled, EstimateStatus.Canceled, InvoiceStatus.Pending, false)]
    public void An_Active_Job_can_be_deleted_only_with_no_Invoice_or_a_Pending_one(
        JobStatus status, EstimateStatus? estimate, InvoiceStatus invoice, bool expected)
    {
        Assert.Equal(expected, JobRules.CanBeDeleted(status, estimate, invoice));
    }

    [Theory]
    [InlineData(JobStatus.Active, false)]
    [InlineData(JobStatus.Canceled, true)]
    [InlineData(JobStatus.Completed, true)]
    public void Every_status_but_Active_is_locked(JobStatus status, bool expected)
    {
        Assert.Equal(expected, JobRules.IsLocked(status));
    }

    [Fact]
    public void A_status_the_lock_rule_does_not_know_is_locked()
    {
        // A status added later is locked until the rule learns it: nothing can change a Job in a status nobody thought about.
        Assert.True(JobRules.IsLocked((JobStatus)99));
    }

    [Fact]
    public void A_status_the_guard_does_not_know_cannot_be_deleted()
    {
        // The guard is a list of what may be deleted: a status added later is refused until the guard learns it.
        Assert.False(JobRules.CanBeDeleted((JobStatus)99, null));
    }

    private static DateTimeOffset Utc(int year, int month, int day, int hour, int minute) =>
        new(year, month, day, hour, minute, 0, TimeSpan.Zero);
}