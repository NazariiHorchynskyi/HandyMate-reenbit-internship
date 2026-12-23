using ServiceProvider.Domain.Jobs;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Domain.Tests.Jobs;

/// <summary>
/// A Completed or Canceled Job locks its Visits (Story 3.5, Design Note 3.5-T1a, decision A1): <see cref="Job.AddVisit"/>,
/// <see cref="Job.UpdateVisit"/> and <see cref="Job.RemoveVisit"/> throw <see cref="VisitRule.JobLocked"/> before every
/// other rule. Each test makes its Job Canceled or Completed through <see cref="Job.Cancel"/> or <see cref="Job.Complete"/>,
/// so all fail until 3.5-T1b.
/// </summary>
public sealed class JobLockedVisitTests
{
    private static readonly Guid ProviderId = Guid.NewGuid();
    private static readonly Guid CustomerId = Guid.NewGuid();
    private static readonly DateTimeOffset UtcNow = new(2026, 11, 24, 18, 0, 0, TimeSpan.Zero);
    private static readonly DateOnly Today = new(2026, 11, 25);

    // Noon on Today in the Provider's time zone: what the handler passes as the local time now.
    private static readonly DateTime Now = Today.ToDateTime(new TimeOnly(12, 0));
    private static readonly VisitInput TodayVisit = new(Today, new TimeOnly(9, 0), new TimeOnly(10, 0), "Replace the valve");
    private static readonly VisitInput LaterVisit = new(new DateOnly(2026, 11, 27), new TimeOnly(14, 30), new TimeOnly(16, 0), "Fit the new tap");
    private static readonly VisitInput PastVisit = new(new DateOnly(2026, 11, 24), new TimeOnly(9, 0), new TimeOnly(10, 0), "Inspect the leak");

    public static TheoryData<JobStatus> LockedStatuses => new() { JobStatus.Completed, JobStatus.Canceled };

    [Theory]
    [MemberData(nameof(LockedStatuses))]
    public void AddVisit_on_a_locked_Job_throws_JobLocked_and_changes_nothing(JobStatus status)
    {
        var job = LockedJob(status, TodayVisit, LaterVisit);
        var version = job.Version;

        var exception = Assert.Throws<VisitRuleException>(() => job.AddVisit(LaterVisit, UtcNow, Now));

        Assert.Equal(VisitRule.JobLocked, exception.Rule);
        Assert.Equal(2, job.Visits.Count);
        Assert.Equal(version, job.Version);
    }

    [Theory]
    [MemberData(nameof(LockedStatuses))]
    public void UpdateVisit_on_a_locked_Job_throws_JobLocked_and_changes_nothing(JobStatus status)
    {
        var job = LockedJob(status, TodayVisit, LaterVisit);
        var visit = job.Visits.Single(each => each.Date == LaterVisit.Date);

        var exception = Assert.Throws<VisitRuleException>(() => job.UpdateVisit(visit.Id, LaterVisit with { Purpose = "Changed" }, Now));

        Assert.Equal(VisitRule.JobLocked, exception.Rule);
        Assert.Equal(LaterVisit.Purpose, visit.Purpose);
        Assert.Equal(0, visit.Version);
    }

    [Theory]
    [MemberData(nameof(LockedStatuses))]
    public void RemoveVisit_on_a_locked_Job_throws_JobLocked_and_changes_nothing(JobStatus status)
    {
        var job = LockedJob(status, TodayVisit, LaterVisit);
        var visit = job.Visits.Single(each => each.Date == LaterVisit.Date);
        var version = job.Version;

        var exception = Assert.Throws<VisitRuleException>(() => job.RemoveVisit(visit.Id, Now));

        Assert.Equal(VisitRule.JobLocked, exception.Rule);
        Assert.Equal(2, job.Visits.Count);
        Assert.Equal(version, job.Version);
    }

    [Theory]
    [MemberData(nameof(LockedStatuses))]
    public void RemoveVisit_of_the_only_Visit_of_a_locked_Job_is_JobLocked_not_VisitsRequired(JobStatus status)
    {
        var job = LockedJob(status, LaterVisit);

        var exception = Assert.Throws<VisitRuleException>(() => job.RemoveVisit(job.Visits.Single().Id, Now));

        Assert.Equal(VisitRule.JobLocked, exception.Rule);
        Assert.Single(job.Visits);
    }

    [Theory]
    [MemberData(nameof(LockedStatuses))]
    public void UpdateVisit_and_RemoveVisit_of_a_Visit_that_is_over_are_JobLocked_not_PastLocked(JobStatus status)
    {
        var job = LockedJob(status, PastVisit, LaterVisit);
        var past = job.Visits.Single(each => each.Date == PastVisit.Date);

        // The Visit ended yesterday: on an Active Job both changes would be PastLocked.
        var update = Assert.Throws<VisitRuleException>(() => job.UpdateVisit(past.Id, LaterVisit, Now));
        var remove = Assert.Throws<VisitRuleException>(() => job.RemoveVisit(past.Id, Now));

        Assert.Equal(VisitRule.JobLocked, update.Rule);
        Assert.Equal(VisitRule.JobLocked, remove.Rule);
    }

    [Theory]
    [MemberData(nameof(LockedStatuses))]
    public void AddVisit_to_a_locked_Job_with_5_Visits_is_JobLocked_not_TooManyVisits(JobStatus status)
    {
        var job = LockedJob(status, Visits(5));

        var exception = Assert.Throws<VisitRuleException>(() => job.AddVisit(LaterVisit, UtcNow, Now));

        Assert.Equal(VisitRule.JobLocked, exception.Rule);
        Assert.Equal(5, job.Visits.Count);
    }

    [Fact]
    public void The_Visits_of_a_Job_moved_back_to_Active_can_be_changed_again()
    {
        var job = LockedJob(JobStatus.Canceled, TodayVisit, LaterVisit);
        job.MoveToActive();

        var visit = job.AddVisit(LaterVisit, UtcNow, Now);

        Assert.Contains(visit, job.Visits);
    }

    // A Job with these Visits, then Canceled or Completed the way the Domain does it.
    private static Job LockedJob(JobStatus status, params VisitInput[] visits)
    {
        var job = Job.Create(ProviderId, CustomerId, UtcNow.AddDays(-2), "America/Chicago", null, "Fix kitchen sink", visits);
        if (status == JobStatus.Canceled)
        {
            job.Cancel(Today, TestDocumentDetails.Any);
        }
        else
        {
            job.Complete(Today);
        }

        return job;
    }

    private static VisitInput[] Visits(int count) =>
        [.. Enumerable.Range(0, count).Select(day => TodayVisit with { Date = TodayVisit.Date.AddDays(day) })];
}