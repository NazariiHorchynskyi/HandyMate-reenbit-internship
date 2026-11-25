using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Domain.Tests.Jobs;

/// <summary>
/// Adding, changing and removing one Visit of a Job (Story 3.3, Design Note 3.3-T1a/T1b, sections 4.1 to 4.3). Every
/// test builds its Job with <see cref="Job.Create"/>, so it fails until 3.1-T1b and 3.3-T1b are done.
/// </summary>
public sealed class JobVisitTests
{
    private const string Chicago = "America/Chicago";

    // U+2028 (Unicode line separator): a line break that is neither CR nor LF.
    private const string LineSeparator = "\u2028";

    private static readonly Guid ProviderId = Guid.NewGuid();
    private static readonly Guid CustomerId = Guid.NewGuid();
    private static readonly DateTimeOffset UtcNow = new(2026, 11, 24, 18, 0, 0, TimeSpan.Zero);
    private static readonly DateOnly Today = new(2026, 11, 25);
    private static readonly VisitInput PastVisit = new(new DateOnly(2026, 11, 24), new TimeOnly(9, 0), new TimeOnly(10, 0), "Inspect the leak");
    private static readonly VisitInput TodayVisit = new(Today, new TimeOnly(9, 0), new TimeOnly(10, 0), "Replace the valve");
    private static readonly VisitInput LaterVisit = new(new DateOnly(2026, 11, 27), new TimeOnly(14, 30), new TimeOnly(16, 0), "Fit the new tap");

    [Fact]
    public void AddVisit_returns_the_new_Visit_with_its_own_id_the_Jobs_id_version_0_and_a_trimmed_purpose()
    {
        var job = NewJob(TodayVisit);

        var visit = job.AddVisit(new VisitInput(new DateOnly(2026, 12, 1), new TimeOnly(8, 0), new TimeOnly(9, 30), "  Fit  the new tap \n"));

        Assert.NotEqual(Guid.Empty, visit.Id);
        Assert.Equal(job.Id, visit.JobId);
        Assert.Equal(0, visit.Version);
        Assert.Equal(
            (new DateOnly(2026, 12, 1), new TimeOnly(8, 0), new TimeOnly(9, 30), "Fit  the new tap"),
            (visit.Date, visit.StartTime, visit.EndTime, visit.Purpose));
        Assert.Contains(visit, job.Visits);
        Assert.Equal(2, job.Visits.Count);
        Assert.Equal(2, job.Visits.Select(each => each.Id).Distinct().Count());
    }

    [Fact]
    public void AddVisit_raises_the_Job_version_by_1()
    {
        var job = NewJob(TodayVisit);

        job.AddVisit(LaterVisit);
        Assert.Equal(1, job.Version);

        job.AddVisit(LaterVisit);
        Assert.Equal(2, job.Version);
    }

    [Fact]
    public void AddVisit_makes_the_5th_Visit_and_refuses_the_6th_with_TooManyVisits_and_changes_nothing()
    {
        var job = NewJob(Visits(4));

        job.AddVisit(LaterVisit);
        Assert.Equal(5, job.Visits.Count);
        var versionAtFive = job.Version;

        var exception = Assert.Throws<VisitRuleException>(() => job.AddVisit(LaterVisit));

        Assert.Equal(VisitRule.TooManyVisits, exception.Rule);
        Assert.Equal(5, job.Visits.Count);
        Assert.Equal(versionAtFive, job.Version);
    }

    [Fact]
    public void AddVisit_saves_a_Visit_that_overlaps_another()
    {
        var job = NewJob(TodayVisit);

        var visit = job.AddVisit(TodayVisit with { StartTime = new TimeOnly(9, 30), EndTime = new TimeOnly(10, 30) });

        Assert.Contains(visit, job.Visits);
    }

    public static TheoryData<VisitInput> BrokenVisits => new()
    {
        { LaterVisit with { Purpose = "" } },
        { LaterVisit with { Purpose = "   " } },
        { LaterVisit with { Purpose = new string('p', 101) } },
        { LaterVisit with { Purpose = "Fit" + LineSeparator + "the tap" } },
        { LaterVisit with { EndTime = LaterVisit.StartTime } },
        { LaterVisit with { EndTime = new TimeOnly(8, 0) } },
    };

    [Theory]
    [MemberData(nameof(BrokenVisits))]
    public void AddVisit_with_a_broken_value_throws_an_ArgumentException_and_changes_nothing(VisitInput broken)
    {
        var job = NewJob(TodayVisit);

        Assert.Throws<ArgumentException>(() => job.AddVisit(broken));

        Assert.Single(job.Visits);
        Assert.Equal(0, job.Version);
    }

    [Fact]
    public void UpdateVisit_replaces_every_field_and_trims_the_purpose()
    {
        var job = NewJob(TodayVisit, LaterVisit);
        var id = job.Visits.Single(visit => visit.Date == LaterVisit.Date).Id;

        job.UpdateVisit(id, new VisitInput(new DateOnly(2026, 12, 3), new TimeOnly(7, 0), new TimeOnly(8, 15), "  Check  the pump "), Today);

        var changed = job.Visits.Single(visit => visit.Id == id);
        Assert.Equal(
            (new DateOnly(2026, 12, 3), new TimeOnly(7, 0), new TimeOnly(8, 15), "Check  the pump"),
            (changed.Date, changed.StartTime, changed.EndTime, changed.Purpose));
        Assert.Equal(job.Id, changed.JobId);
    }

    [Fact]
    public void UpdateVisit_raises_only_that_Visits_version_by_1_and_leaves_the_Job_version_and_the_other_Visits()
    {
        var job = NewJob(TodayVisit, LaterVisit);
        var id = job.Visits.Single(visit => visit.Date == LaterVisit.Date).Id;
        var other = job.Visits.Single(visit => visit.Id != id);

        job.UpdateVisit(id, LaterVisit with { Purpose = "Check the pump" }, Today);
        Assert.Equal(1, job.Visits.Single(visit => visit.Id == id).Version);

        job.UpdateVisit(id, LaterVisit with { Purpose = "Check the pump again" }, Today);
        Assert.Equal(2, job.Visits.Single(visit => visit.Id == id).Version);

        Assert.Equal(0, job.Version);
        Assert.Equal(0, other.Version);
        Assert.Equal(TodayVisit.Purpose, other.Purpose);
    }

    [Fact]
    public void UpdateVisit_of_a_Visit_dated_today_is_fine()
    {
        var job = NewJob(TodayVisit);
        var id = job.Visits.Single().Id;

        job.UpdateVisit(id, TodayVisit with { Purpose = "Check the pump" }, Today);

        Assert.Equal("Check the pump", job.Visits.Single().Purpose);
    }

    [Fact]
    public void UpdateVisit_of_a_Visit_dated_before_today_throws_PastLocked_and_changes_nothing()
    {
        var job = NewJob(PastVisit, LaterVisit);
        var past = job.Visits.Single(visit => visit.Date == PastVisit.Date);

        var exception = Assert.Throws<VisitRuleException>(() => job.UpdateVisit(past.Id, LaterVisit, Today));

        Assert.Equal(VisitRule.PastLocked, exception.Rule);
        Assert.Equal(PastVisit.Date, past.Date);
        Assert.Equal(PastVisit.Purpose, past.Purpose);
        Assert.Equal(0, past.Version);
        Assert.Equal(0, job.Version);
    }

    [Fact]
    public void UpdateVisit_with_an_unknown_id_throws_an_ArgumentException()
    {
        var job = NewJob(TodayVisit);

        Assert.Throws<ArgumentException>(() => job.UpdateVisit(Guid.NewGuid(), LaterVisit, Today));
    }

    [Theory]
    [MemberData(nameof(BrokenVisits))]
    public void UpdateVisit_with_a_broken_value_throws_an_ArgumentException_and_changes_nothing(VisitInput broken)
    {
        var job = NewJob(TodayVisit);
        var visit = job.Visits.Single();

        Assert.Throws<ArgumentException>(() => job.UpdateVisit(visit.Id, broken, Today));

        Assert.Equal(TodayVisit.Purpose, visit.Purpose);
        Assert.Equal(TodayVisit.EndTime, visit.EndTime);
        Assert.Equal(0, visit.Version);
    }

    [Fact]
    public void RemoveVisit_removes_that_Visit_only_and_raises_the_Job_version_by_1()
    {
        var job = NewJob(TodayVisit, LaterVisit);
        var removed = job.Visits.Single(visit => visit.Date == LaterVisit.Date);
        var kept = job.Visits.Single(visit => visit.Id != removed.Id);

        job.RemoveVisit(removed.Id, Today);

        Assert.Same(kept, Assert.Single(job.Visits));
        Assert.Equal(1, job.Version);
    }

    [Fact]
    public void RemoveVisit_of_a_Visit_dated_today_is_fine()
    {
        var job = NewJob(TodayVisit, LaterVisit);
        var id = job.Visits.Single(visit => visit.Date == Today).Id;

        job.RemoveVisit(id, Today);

        Assert.DoesNotContain(job.Visits, visit => visit.Id == id);
    }

    [Fact]
    public void RemoveVisit_of_the_only_Visit_throws_VisitsRequired_and_changes_nothing()
    {
        var job = NewJob(TodayVisit);

        var exception = Assert.Throws<VisitRuleException>(() => job.RemoveVisit(job.Visits.Single().Id, Today));

        Assert.Equal(VisitRule.VisitsRequired, exception.Rule);
        Assert.Single(job.Visits);
        Assert.Equal(0, job.Version);
    }

    [Fact]
    public void RemoveVisit_of_a_Visit_dated_before_today_throws_PastLocked_and_changes_nothing()
    {
        var job = NewJob(PastVisit, LaterVisit);
        var past = job.Visits.Single(visit => visit.Date == PastVisit.Date);

        var exception = Assert.Throws<VisitRuleException>(() => job.RemoveVisit(past.Id, Today));

        Assert.Equal(VisitRule.PastLocked, exception.Rule);
        Assert.Equal(2, job.Visits.Count);
        Assert.Equal(0, job.Version);
    }

    [Fact]
    public void RemoveVisit_with_an_unknown_id_throws_an_ArgumentException()
    {
        var job = NewJob(TodayVisit, LaterVisit);

        Assert.Throws<ArgumentException>(() => job.RemoveVisit(Guid.NewGuid(), Today));

        Assert.Equal(2, job.Visits.Count);
        Assert.Equal(0, job.Version);
    }

    private static Job NewJob(params VisitInput[] visits) =>
        Job.Create(ProviderId, CustomerId, UtcNow, Chicago, null, "Fix kitchen sink", visits);

    private static VisitInput[] Visits(int count) =>
        [.. Enumerable.Range(0, count).Select(day => TodayVisit with { Date = TodayVisit.Date.AddDays(day) })];
}