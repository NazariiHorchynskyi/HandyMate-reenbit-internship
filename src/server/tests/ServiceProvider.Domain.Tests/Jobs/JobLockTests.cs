using ServiceProvider.Domain.Jobs;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Domain.Tests.Jobs;

/// <summary>
/// The one lock rule (<see cref="JobRules.IsLocked"/>, review of 3.6-T1): every guard that refuses a locked Job (the Visit
/// changes, the edit and the delete) refuses exactly the statuses the rule locks, for every <see cref="JobStatus"/>. A status
/// added later fails here until this test can reach it, so the guards cannot drift apart unnoticed.
/// </summary>
public sealed class JobLockTests
{
    private static readonly DateTimeOffset UtcNow = new(2026, 11, 24, 18, 0, 0, TimeSpan.Zero);
    private static readonly DateTime LocalNow = new(2026, 11, 24, 12, 0, 0);
    private static readonly VisitInput FirstVisit = new(new DateOnly(2026, 11, 25), new TimeOnly(9, 0), new TimeOnly(10, 0), "Inspect the leak");
    private static readonly VisitInput SecondVisit = new(new DateOnly(2026, 11, 27), new TimeOnly(14, 30), new TimeOnly(16, 0), "Fit the new tap");

    public static TheoryData<JobStatus> EveryStatus => [.. Enum.GetValues<JobStatus>()];

    [Theory]
    [MemberData(nameof(EveryStatus))]
    public void Adding_a_Visit_is_refused_exactly_when_the_Job_is_locked(JobStatus status)
    {
        var job = JobIn(status);

        if (JobRules.IsLocked(status))
        {
            var exception = Assert.Throws<VisitRuleException>(() => job.AddVisit(SecondVisit, UtcNow, LocalNow));
            Assert.Equal(VisitRule.JobLocked, exception.Rule);
        }
        else
        {
            job.AddVisit(SecondVisit, UtcNow, LocalNow);
            Assert.Equal(2, job.Visits.Count);
        }
    }

    [Theory]
    [MemberData(nameof(EveryStatus))]
    public void Changing_or_deleting_a_Visit_is_refused_exactly_when_the_Job_is_locked(JobStatus status)
    {
        var job = JobIn(status, FirstVisit, SecondVisit);
        var visitId = job.Visits[0].Id;

        if (JobRules.IsLocked(status))
        {
            Assert.Equal(VisitRule.JobLocked, Assert.Throws<VisitRuleException>(() => job.UpdateVisit(visitId, SecondVisit, LocalNow)).Rule);
            Assert.Equal(VisitRule.JobLocked, Assert.Throws<VisitRuleException>(() => job.RemoveVisit(visitId, LocalNow)).Rule);
        }
        else
        {
            job.UpdateVisit(visitId, SecondVisit, LocalNow);
            job.RemoveVisit(visitId, LocalNow);
            Assert.Single(job.Visits);
        }
    }

    [Theory]
    [MemberData(nameof(EveryStatus))]
    public void An_edit_is_refused_exactly_when_the_Job_is_locked(JobStatus status)
    {
        var job = JobIn(status);

        if (JobRules.IsLocked(status))
        {
            var exception = Assert.Throws<JobRuleException>(() => job.Update("Replace the water heater", null));
            Assert.Contains(exception.Rule, new[] { JobRule.Locked, JobRule.CompletedLocked });
        }
        else
        {
            job.Update("Replace the water heater", null);
            Assert.Equal("Replace the water heater", job.Description);
        }
    }

    [Theory]
    [MemberData(nameof(EveryStatus))]
    public void A_delete_is_refused_for_the_lock_exactly_when_the_Job_is_locked(JobStatus status)
    {
        var job = JobIn(status);

        if (JobRules.IsLocked(status))
        {
            Assert.False(job.CanBeDeleted);
            var exception = Assert.Throws<JobRuleException>(job.GuardDelete);
            Assert.Contains(exception.Rule, new[] { JobRule.Locked, JobRule.CompletedLocked });
        }
        else
        {
            // A Job that is not locked and has no Estimate can be deleted; JobRulesTests covers the Estimate (Story 4.1), and Epic 5 adds the Invoice.
            Assert.True(job.CanBeDeleted);
            job.GuardDelete();
        }
    }

    // A Job in the status, reached the only way the Domain allows. A new status needs its way in here first.
    private static Job JobIn(JobStatus status, params VisitInput[] visits)
    {
        var job = Job.Create(Guid.NewGuid(), Guid.NewGuid(), UtcNow, "America/Chicago", "12 Main St", "Fix kitchen sink", visits.Length == 0 ? [FirstVisit] : visits);
        switch (status)
        {
            case JobStatus.Active:
                break;
            case JobStatus.Canceled:
                job.Cancel(new DateOnly(2026, 11, 24), TestDocumentDetails.Any);
                break;
            case JobStatus.Completed:
                job.Complete(new DateOnly(2026, 11, 24));
                break;
            default:
                throw new InvalidOperationException($"Teach {nameof(JobLockTests)} how a Job becomes {status}, then check every guard agrees with JobRules.IsLocked.");
        }

        return job;
    }
}