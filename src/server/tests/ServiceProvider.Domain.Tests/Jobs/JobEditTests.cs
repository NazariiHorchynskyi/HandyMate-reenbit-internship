using ServiceProvider.Domain.Jobs;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Domain.Tests.Jobs;

/// <summary>
/// Editing and deleting a Job (Story 3.6, Design Note 3.6-T1): <see cref="Job.Update"/> changes only the description and the
/// address and raises <see cref="Job.Version"/> by 1; <see cref="Job.GuardDelete"/> answers the status lock first, then the
/// one delete guard. Every test builds its Job with <see cref="Job.Create"/>.
/// </summary>
public sealed class JobEditTests
{
    private static readonly Guid ProviderId = Guid.NewGuid();
    private static readonly Guid CustomerId = Guid.NewGuid();
    private static readonly DateTimeOffset UtcNow = new(2026, 11, 24, 18, 0, 0, TimeSpan.Zero);
    private static readonly DateOnly CanceledDay = new(2026, 11, 25);
    private static readonly DateOnly PaidDay = new(2026, 11, 26);
    private static readonly VisitInput FirstVisit = new(new DateOnly(2026, 11, 25), new TimeOnly(9, 0), new TimeOnly(10, 0), "Inspect the leak");
    private static readonly VisitInput SecondVisit = new(new DateOnly(2026, 11, 27), new TimeOnly(14, 30), new TimeOnly(16, 0), "Fit the new tap");

    [Fact]
    public void Update_sets_the_trimmed_description_and_the_cleaned_address_and_raises_the_version_by_1()
    {
        var job = NewJob();

        job.Update("  Replace the water heater ", " 40  Oak Ave,  Unit 2 ");

        Assert.Equal("Replace the water heater", job.Description);
        Assert.Equal("40 Oak Ave, Unit 2", job.Address);
        Assert.Equal(1, job.Version);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void Update_with_an_empty_address_clears_it(string? address)
    {
        var job = NewJob();

        job.Update("Fix kitchen sink", address);

        Assert.Null(job.Address);
        Assert.Equal(1, job.Version);
    }

    [Fact]
    public void Update_does_not_touch_the_Customer_the_Visits_the_status_or_the_creation_day()
    {
        var job = NewJob(FirstVisit, SecondVisit);
        var before = Snapshot(job);
        var createdOn = job.CreatedOn;

        job.Update("Replace the water heater", "40 Oak Ave");

        Assert.Equal(before, Snapshot(job));
        Assert.Equal(CustomerId, job.CustomerId);
        Assert.Equal(ProviderId, job.ProviderId);
        Assert.Equal(JobStatus.Active, job.Status);
        Assert.Equal(createdOn, job.CreatedOn);
    }

    [Fact]
    public void Update_twice_raises_the_version_each_time()
    {
        var job = NewJob();

        job.Update("First", null);
        job.Update("Second", null);

        Assert.Equal("Second", job.Description);
        Assert.Equal(2, job.Version);
    }

    [Fact]
    public void Update_on_a_Canceled_Job_throws_Locked_and_changes_nothing()
    {
        var job = NewJob();
        job.Cancel(CanceledDay, TestDocumentDetails.Any);

        var exception = Assert.Throws<JobRuleException>(() => job.Update("Replace the water heater", "40 Oak Ave"));

        Assert.Equal(JobRule.Locked, exception.Rule);
        AssertUnchanged(job, version: 1);
    }

    [Fact]
    public void Update_on_a_Completed_Job_throws_CompletedLocked_and_changes_nothing()
    {
        var job = NewJob();
        job.Complete(PaidDay);

        var exception = Assert.Throws<JobRuleException>(() => job.Update("Replace the water heater", "40 Oak Ave"));

        Assert.Equal(JobRule.CompletedLocked, exception.Rule);
        AssertUnchanged(job, version: 1);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("Fix\nsink")]
    public void Update_with_a_description_that_breaks_a_rule_throws_an_ArgumentException_and_changes_nothing(string description)
    {
        var job = NewJob();

        Assert.Throws<ArgumentException>(() => job.Update(description, null));

        AssertUnchanged(job, version: 0);
    }

    [Fact]
    public void Update_with_a_description_of_101_characters_throws_and_100_is_saved()
    {
        var job = NewJob();

        Assert.Throws<ArgumentException>(() => job.Update(new string('d', 101), null));
        job.Update(new string('d', 100), null);

        Assert.Equal(new string('d', 100), job.Description);
    }

    [Fact]
    public void Update_with_an_address_over_250_characters_or_a_bad_character_throws_and_changes_nothing()
    {
        var job = NewJob();

        Assert.Throws<ArgumentException>(() => job.Update("Fix kitchen sink", new string('a', 251)));
        Assert.Throws<ArgumentException>(() => job.Update("Fix kitchen sink", "12 Main St @ the back"));

        AssertUnchanged(job, version: 0);
    }

    [Fact]
    public void Update_checks_its_arguments_before_the_status()
    {
        // As Cancel: a bad value is a bug of the caller, told before any Job rule.
        var job = NewJob();
        job.Cancel(CanceledDay, TestDocumentDetails.Any);

        Assert.Throws<ArgumentException>(() => job.Update(" ", null));
    }

    [Fact]
    public void An_Active_Job_can_be_deleted_and_GuardDelete_passes()
    {
        var job = NewJob();

        Assert.True(job.CanBeDeleted);
        job.GuardDelete();

        Assert.Equal(0, job.Version);
    }

    [Fact]
    public void A_Canceled_Job_cannot_be_deleted_and_GuardDelete_throws_Locked()
    {
        var job = NewJob();
        job.Cancel(CanceledDay, TestDocumentDetails.Any);

        Assert.False(job.CanBeDeleted);
        var exception = Assert.Throws<JobRuleException>(job.GuardDelete);

        Assert.Equal(JobRule.Locked, exception.Rule);
    }

    [Fact]
    public void A_Completed_Job_cannot_be_deleted_and_GuardDelete_throws_CompletedLocked()
    {
        var job = NewJob();
        job.Complete(PaidDay);

        Assert.False(job.CanBeDeleted);
        var exception = Assert.Throws<JobRuleException>(job.GuardDelete);

        Assert.Equal(JobRule.CompletedLocked, exception.Rule);
    }

    [Fact]
    public void A_Job_moved_back_to_Active_can_be_deleted_again()
    {
        var job = NewJob();
        job.Cancel(CanceledDay, TestDocumentDetails.Any);
        job.MoveToActive();

        Assert.True(job.CanBeDeleted);
        job.GuardDelete();
    }

    private static void AssertUnchanged(Job job, int version)
    {
        Assert.Equal("Fix kitchen sink", job.Description);
        Assert.Equal("12 Main St", job.Address);
        Assert.Equal(version, job.Version);
    }

    private static Job NewJob(params VisitInput[] visits) =>
        Job.Create(ProviderId, CustomerId, UtcNow, "America/Chicago", "12 Main St", "Fix kitchen sink", visits.Length == 0 ? [FirstVisit] : visits);

    // The Visits as they are, in a form that compares by value: an edit must leave every one of them alone.
    private static (Guid Id, DateOnly Date, TimeOnly Start, TimeOnly End, string Purpose, int Position, int Version)[] Snapshot(Job job) =>
        [.. job.Visits.Select(visit => (visit.Id, visit.Date, visit.StartTime, visit.EndTime, visit.Purpose, visit.Position, visit.Version))];
}