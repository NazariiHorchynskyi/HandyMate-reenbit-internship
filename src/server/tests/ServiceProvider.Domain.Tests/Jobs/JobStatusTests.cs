using ServiceProvider.Domain.Jobs;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Domain.Tests.Jobs;

/// <summary>
/// The status of a Job and its changes (Story 3.5, Design Note 3.5-T1a, sections 4.1 and 4.3): a new Job is Active;
/// <see cref="Job.Cancel"/>, <see cref="Job.MoveToActive"/> and <see cref="Job.Complete"/> each raise
/// <see cref="Job.Version"/> by 1 and never touch the Visits. Every test builds its Job with <see cref="Job.Create"/>, and
/// all but the first fail until 3.5-T1b.
/// </summary>
public sealed class JobStatusTests
{
    private static readonly Guid ProviderId = Guid.NewGuid();
    private static readonly Guid CustomerId = Guid.NewGuid();
    private static readonly DateTimeOffset UtcNow = new(2026, 11, 24, 18, 0, 0, TimeSpan.Zero);
    private static readonly DateOnly CanceledDay = new(2026, 11, 25);
    private static readonly DateOnly PaidDay = new(2026, 11, 26);
    private static readonly VisitInput FirstVisit = new(new DateOnly(2026, 11, 25), new TimeOnly(9, 0), new TimeOnly(10, 0), "Inspect the leak");
    private static readonly VisitInput SecondVisit = new(new DateOnly(2026, 11, 27), new TimeOnly(14, 30), new TimeOnly(16, 0), "Fit the new tap");

    [Fact]
    public void A_new_Job_is_Active_with_no_CanceledOn_and_no_PaidOn()
    {
        var job = NewJob();

        Assert.Equal(JobStatus.Active, job.Status);
        Assert.Null(job.CanceledOn);
        Assert.Null(job.PaidOn);
    }

    [Fact]
    public void Cancel_makes_an_Active_Job_Canceled_on_the_given_day_and_raises_the_version_by_1()
    {
        var job = NewJob();

        job.Cancel(CanceledDay, TestDocumentDetails.Any);

        Assert.Equal(JobStatus.Canceled, job.Status);
        Assert.Equal(CanceledDay, job.CanceledOn);
        Assert.Null(job.PaidOn);
        Assert.Equal(1, job.Version);
    }

    [Fact]
    public void Cancel_does_not_touch_the_Visits_or_their_versions()
    {
        var job = NewJob(FirstVisit, SecondVisit);
        var before = Snapshot(job);

        job.Cancel(CanceledDay, TestDocumentDetails.Any);

        Assert.Equal(before, Snapshot(job));
    }

    [Fact]
    public void Cancel_on_a_Completed_Job_throws_CompletedLocked_and_changes_nothing()
    {
        var job = NewJob();
        job.Complete(PaidDay);

        var exception = Assert.Throws<JobStatusRuleException>(() => job.Cancel(CanceledDay, TestDocumentDetails.Any));

        Assert.Equal(JobStatusRule.CompletedLocked, exception.Rule);
        Assert.Equal(JobStatus.Completed, job.Status);
        Assert.Null(job.CanceledOn);
        Assert.Equal(PaidDay, job.PaidOn);
        Assert.Equal(1, job.Version);
    }

    [Fact]
    public void Cancel_on_a_Canceled_Job_throws_AlreadyCanceled_and_changes_nothing()
    {
        var job = NewJob();
        job.Cancel(CanceledDay, TestDocumentDetails.Any);

        var exception = Assert.Throws<JobStatusRuleException>(() => job.Cancel(CanceledDay.AddDays(1), TestDocumentDetails.Any));

        Assert.Equal(JobStatusRule.AlreadyCanceled, exception.Rule);
        Assert.Equal(JobStatus.Canceled, job.Status);
        Assert.Equal(CanceledDay, job.CanceledOn);
        Assert.Equal(1, job.Version);
    }

    [Fact]
    public void MoveToActive_makes_a_Canceled_Job_Active_clears_CanceledOn_and_raises_the_version_by_1()
    {
        var job = NewJob();
        job.Cancel(CanceledDay, TestDocumentDetails.Any);

        job.MoveToActive();

        Assert.Equal(JobStatus.Active, job.Status);
        Assert.Null(job.CanceledOn);
        Assert.Null(job.PaidOn);
        Assert.Equal(2, job.Version);
    }

    [Fact]
    public void MoveToActive_does_not_touch_the_Visits_or_their_versions()
    {
        var job = NewJob(FirstVisit, SecondVisit);
        job.Cancel(CanceledDay, TestDocumentDetails.Any);
        var before = Snapshot(job);

        job.MoveToActive();

        Assert.Equal(before, Snapshot(job));
    }

    [Fact]
    public void MoveToActive_on_an_Active_Job_throws_NotCanceled_and_changes_nothing()
    {
        var job = NewJob();

        var exception = Assert.Throws<JobStatusRuleException>(job.MoveToActive);

        Assert.Equal(JobStatusRule.NotCanceled, exception.Rule);
        Assert.Equal(JobStatus.Active, job.Status);
        Assert.Equal(0, job.Version);
    }

    [Fact]
    public void MoveToActive_on_a_Completed_Job_throws_NotCanceled_and_changes_nothing()
    {
        var job = NewJob();
        job.Complete(PaidDay);

        var exception = Assert.Throws<JobStatusRuleException>(job.MoveToActive);

        Assert.Equal(JobStatusRule.NotCanceled, exception.Rule);
        Assert.Equal(JobStatus.Completed, job.Status);
        Assert.Equal(PaidDay, job.PaidOn);
        Assert.Equal(1, job.Version);
    }

    [Fact]
    public void A_Job_canceled_and_moved_to_Active_can_be_canceled_again()
    {
        var job = NewJob();
        job.Cancel(CanceledDay, TestDocumentDetails.Any);
        job.MoveToActive();

        job.Cancel(CanceledDay.AddDays(2), TestDocumentDetails.Any);

        Assert.Equal(JobStatus.Canceled, job.Status);
        Assert.Equal(CanceledDay.AddDays(2), job.CanceledOn);
        Assert.Equal(3, job.Version);
    }

    [Fact]
    public void Complete_makes_an_Active_Job_Completed_on_the_given_day_and_raises_the_version_by_1()
    {
        var job = NewJob();

        job.Complete(PaidDay);

        Assert.Equal(JobStatus.Completed, job.Status);
        Assert.Equal(PaidDay, job.PaidOn);
        Assert.Null(job.CanceledOn);
        Assert.Equal(1, job.Version);
    }

    [Fact]
    public void Complete_does_not_touch_the_Visits_or_their_versions()
    {
        var job = NewJob(FirstVisit, SecondVisit);
        var before = Snapshot(job);

        job.Complete(PaidDay);

        Assert.Equal(before, Snapshot(job));
    }

    [Fact]
    public void Complete_on_a_Canceled_Job_throws_NotActive_and_changes_nothing()
    {
        var job = NewJob();
        job.Cancel(CanceledDay, TestDocumentDetails.Any);

        var exception = Assert.Throws<JobStatusRuleException>(() => job.Complete(PaidDay));

        Assert.Equal(JobStatusRule.NotActive, exception.Rule);
        Assert.Equal(JobStatus.Canceled, job.Status);
        Assert.Null(job.PaidOn);
        Assert.Equal(1, job.Version);
    }

    [Fact]
    public void Complete_on_a_Completed_Job_throws_NotActive_and_changes_nothing()
    {
        var job = NewJob();
        job.Complete(PaidDay);

        var exception = Assert.Throws<JobStatusRuleException>(() => job.Complete(PaidDay.AddDays(1)));

        Assert.Equal(JobStatusRule.NotActive, exception.Rule);
        Assert.Equal(PaidDay, job.PaidOn);
        Assert.Equal(1, job.Version);
    }

    [Fact]
    public void Complete_with_the_default_date_throws_an_ArgumentException_and_changes_nothing()
    {
        var job = NewJob();

        Assert.Throws<ArgumentException>(() => job.Complete(default));

        Assert.Equal(JobStatus.Active, job.Status);
        Assert.Null(job.PaidOn);
        Assert.Equal(0, job.Version);
    }

    private static Job NewJob(params VisitInput[] visits) =>
        Job.Create(ProviderId, CustomerId, UtcNow, "America/Chicago", null, "Fix kitchen sink", visits.Length == 0 ? [FirstVisit] : visits);

    // The Visits as they are, in a form that compares by value: a status change must leave every one of them alone.
    private static (Guid Id, DateOnly Date, TimeOnly Start, TimeOnly End, string Purpose, int Position, int Version)[] Snapshot(Job job) =>
        [.. job.Visits.Select(visit => (visit.Id, visit.Date, visit.StartTime, visit.EndTime, visit.Purpose, visit.Position, visit.Version))];
}