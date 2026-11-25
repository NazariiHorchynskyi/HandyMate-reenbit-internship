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

    // Noon on Today in the Provider's time zone: what the handler passes as the local time now.
    private static readonly DateTime Now = Today.ToDateTime(new TimeOnly(12, 0));
    private static readonly VisitInput PastVisit = new(new DateOnly(2026, 11, 24), new TimeOnly(9, 0), new TimeOnly(10, 0), "Inspect the leak");
    private static readonly VisitInput TodayVisit = new(Today, new TimeOnly(9, 0), new TimeOnly(10, 0), "Replace the valve");
    private static readonly VisitInput LaterVisit = new(new DateOnly(2026, 11, 27), new TimeOnly(14, 30), new TimeOnly(16, 0), "Fit the new tap");

    [Fact]
    public void AddVisit_returns_the_new_Visit_with_its_own_id_the_Jobs_id_version_0_and_a_trimmed_purpose()
    {
        var job = NewJob(TodayVisit);

        var visit = job.AddVisit(new VisitInput(new DateOnly(2026, 12, 1), new TimeOnly(8, 0), new TimeOnly(9, 30), "  Fit  the new tap \n"), UtcNow, Now);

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

        job.AddVisit(LaterVisit, UtcNow, Now);
        Assert.Equal(1, job.Version);

        job.AddVisit(LaterVisit, UtcNow, Now);
        Assert.Equal(2, job.Version);
    }

    [Fact]
    public void AddVisit_makes_the_5th_Visit_and_refuses_the_6th_with_TooManyVisits_and_changes_nothing()
    {
        var job = NewJob(Visits(4));

        job.AddVisit(LaterVisit, UtcNow, Now);
        Assert.Equal(5, job.Visits.Count);
        var versionAtFive = job.Version;

        var exception = Assert.Throws<VisitRuleException>(() => job.AddVisit(LaterVisit, UtcNow, Now));

        Assert.Equal(VisitRule.TooManyVisits, exception.Rule);
        Assert.Equal(5, job.Visits.Count);
        Assert.Equal(versionAtFive, job.Version);
    }

    [Fact]
    public void AddVisit_saves_a_Visit_that_overlaps_another()
    {
        var job = NewJob(TodayVisit);

        var visit = job.AddVisit(TodayVisit with { StartTime = new TimeOnly(9, 30), EndTime = new TimeOnly(10, 30) }, UtcNow, Now);

        Assert.Contains(visit, job.Visits);
    }

    public static TheoryData<VisitInput> BrokenVisits => new()
    {
        { LaterVisit with { Purpose = "" } },
        { LaterVisit with { Purpose = "   " } },
        { LaterVisit with { Purpose = new string('p', 101) } },
        { LaterVisit with { Purpose = "Fit" + LineSeparator + "the tap" } },
        { LaterVisit with { EndTime = LaterVisit.StartTime } },
        { LaterVisit with { StartTime = new TimeOnly(8, 0), EndTime = new TimeOnly(8, 0) } },
    };

    [Theory]
    [MemberData(nameof(BrokenVisits))]
    public void AddVisit_with_a_broken_value_throws_an_ArgumentException_and_changes_nothing(VisitInput broken)
    {
        var job = NewJob(TodayVisit);

        Assert.Throws<ArgumentException>(() => job.AddVisit(broken, UtcNow, Now));

        Assert.Single(job.Visits);
        Assert.Equal(0, job.Version);
    }

    [Fact]
    public void UpdateVisit_replaces_every_field_and_trims_the_purpose()
    {
        var job = NewJob(TodayVisit, LaterVisit);
        var id = job.Visits.Single(visit => visit.Date == LaterVisit.Date).Id;

        job.UpdateVisit(id, new VisitInput(new DateOnly(2026, 12, 3), new TimeOnly(7, 0), new TimeOnly(8, 15), "  Check  the pump "), Now);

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

        job.UpdateVisit(id, LaterVisit with { Purpose = "Check the pump" }, Now);
        Assert.Equal(1, job.Visits.Single(visit => visit.Id == id).Version);

        job.UpdateVisit(id, LaterVisit with { Purpose = "Check the pump again" }, Now);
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

        job.UpdateVisit(id, TodayVisit with { Purpose = "Check the pump" }, Now);

        Assert.Equal("Check the pump", job.Visits.Single().Purpose);
    }

    [Fact]
    public void UpdateVisit_of_a_Visit_dated_before_today_throws_PastLocked_and_changes_nothing()
    {
        var job = NewJob(PastVisit, LaterVisit);
        var past = job.Visits.Single(visit => visit.Date == PastVisit.Date);

        var exception = Assert.Throws<VisitRuleException>(() => job.UpdateVisit(past.Id, LaterVisit, Now));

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

        Assert.Throws<ArgumentException>(() => job.UpdateVisit(Guid.NewGuid(), LaterVisit, Now));
    }

    [Theory]
    [MemberData(nameof(BrokenVisits))]
    public void UpdateVisit_with_a_broken_value_throws_an_ArgumentException_and_changes_nothing(VisitInput broken)
    {
        var job = NewJob(TodayVisit);
        var visit = job.Visits.Single();

        Assert.Throws<ArgumentException>(() => job.UpdateVisit(visit.Id, broken, Now));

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

        job.RemoveVisit(removed.Id, Now);

        Assert.Same(kept, Assert.Single(job.Visits));
        Assert.Equal(1, job.Version);
    }

    [Fact]
    public void RemoveVisit_of_a_Visit_dated_today_is_fine()
    {
        var job = NewJob(TodayVisit, LaterVisit);
        var id = job.Visits.Single(visit => visit.Date == Today).Id;

        job.RemoveVisit(id, Now);

        Assert.DoesNotContain(job.Visits, visit => visit.Id == id);
    }

    [Fact]
    public void RemoveVisit_of_the_only_Visit_throws_VisitsRequired_and_changes_nothing()
    {
        var job = NewJob(TodayVisit);

        var exception = Assert.Throws<VisitRuleException>(() => job.RemoveVisit(job.Visits.Single().Id, Now));

        Assert.Equal(VisitRule.VisitsRequired, exception.Rule);
        Assert.Single(job.Visits);
        Assert.Equal(0, job.Version);
    }

    [Fact]
    public void RemoveVisit_of_a_Visit_dated_before_today_throws_PastLocked_and_changes_nothing()
    {
        var job = NewJob(PastVisit, LaterVisit);
        var past = job.Visits.Single(visit => visit.Date == PastVisit.Date);

        var exception = Assert.Throws<VisitRuleException>(() => job.RemoveVisit(past.Id, Now));

        Assert.Equal(VisitRule.PastLocked, exception.Rule);
        Assert.Equal(2, job.Visits.Count);
        Assert.Equal(0, job.Version);
    }

    [Fact]
    public void RemoveVisit_with_an_unknown_id_throws_an_ArgumentException()
    {
        var job = NewJob(TodayVisit, LaterVisit);

        Assert.Throws<ArgumentException>(() => job.RemoveVisit(Guid.NewGuid(), Now));

        Assert.Equal(2, job.Visits.Count);
        Assert.Equal(0, job.Version);
    }

    // Design Note 3.3-T1b, decision D1: a Visit is locked once both its day and its end have passed.
    private static readonly VisitInput OvernightVisit = PastVisit with { StartTime = new TimeOnly(23, 0), EndTime = new TimeOnly(1, 0) };

    [Fact]
    public void A_Visit_from_11_PM_to_1_AM_yesterday_can_still_be_changed_at_12_59_AM()
    {
        var job = NewJob(OvernightVisit, LaterVisit);
        var visit = job.Visits.Single(each => each.Date == OvernightVisit.Date);

        job.UpdateVisit(visit.Id, OvernightVisit with { Purpose = "Check the pump" }, Today.ToDateTime(new TimeOnly(0, 59)));

        Assert.Equal("Check the pump", visit.Purpose);
        Assert.Equal(1, visit.Version);
    }

    [Fact]
    public void A_Visit_from_11_PM_to_1_AM_yesterday_is_PastLocked_at_1_AM()
    {
        var job = NewJob(OvernightVisit, LaterVisit);
        var visit = job.Visits.Single(each => each.Date == OvernightVisit.Date);
        var oneAm = Today.ToDateTime(new TimeOnly(1, 0));

        Assert.Equal(VisitRule.PastLocked, Assert.Throws<VisitRuleException>(() => job.UpdateVisit(visit.Id, LaterVisit, oneAm)).Rule);
        Assert.Equal(VisitRule.PastLocked, Assert.Throws<VisitRuleException>(() => job.RemoveVisit(visit.Id, oneAm)).Rule);
        Assert.Equal(2, job.Visits.Count);
        Assert.Equal(0, visit.Version);
        Assert.Equal(0, job.Version);
    }

    [Fact]
    public void A_Visit_within_one_day_can_be_changed_until_midnight_after_its_day_and_is_PastLocked_from_then()
    {
        var job = NewJob(PastVisit, LaterVisit);
        var visit = job.Visits.Single(each => each.Date == PastVisit.Date);
        var midnight = Today.ToDateTime(TimeOnly.MinValue);

        // 11:59 PM on its own day, long after its end time.
        job.UpdateVisit(visit.Id, PastVisit with { Purpose = "Check the pump" }, midnight.AddMinutes(-1));
        Assert.Equal(1, visit.Version);

        Assert.Equal(VisitRule.PastLocked, Assert.Throws<VisitRuleException>(() => job.UpdateVisit(visit.Id, LaterVisit, midnight)).Rule);
        Assert.Equal(VisitRule.PastLocked, Assert.Throws<VisitRuleException>(() => job.RemoveVisit(visit.Id, midnight)).Rule);
        Assert.Equal(2, job.Visits.Count);
    }

    // Design Note 3.3-T1b, decision C1: the lock is told before the only-Visit rule.
    [Fact]
    public void RemoveVisit_of_the_only_Visit_when_it_is_over_throws_PastLocked_and_changes_nothing()
    {
        var job = NewJob(PastVisit);

        var exception = Assert.Throws<VisitRuleException>(() => job.RemoveVisit(job.Visits.Single().Id, Now));

        Assert.Equal(VisitRule.PastLocked, exception.Rule);
        Assert.Single(job.Visits);
        Assert.Equal(0, job.Version);
    }

    [Fact]
    public void A_Visit_from_10_PM_to_midnight_can_be_changed_at_11_59_PM_and_is_PastLocked_at_midnight()
    {
        var lateVisit = PastVisit with { StartTime = new TimeOnly(22, 0), EndTime = new TimeOnly(0, 0) };
        var job = NewJob(lateVisit, LaterVisit);
        var visit = job.Visits.Single(each => each.Date == lateVisit.Date);
        var midnight = Today.ToDateTime(TimeOnly.MinValue);

        job.UpdateVisit(visit.Id, lateVisit with { Purpose = "Check the pump" }, midnight.AddMinutes(-1));
        Assert.Equal(1, visit.Version);

        Assert.Equal(VisitRule.PastLocked, Assert.Throws<VisitRuleException>(() => job.UpdateVisit(visit.Id, LaterVisit, midnight)).Rule);
        Assert.Equal("Check the pump", visit.Purpose);
    }

    [Fact]
    public void AddVisit_of_a_Visit_that_is_already_over_throws_an_ArgumentException_and_changes_nothing()
    {
        var job = NewJob(TodayVisit);

        Assert.Throws<ArgumentException>(() => job.AddVisit(PastVisit, UtcNow, Now));
        Assert.Throws<ArgumentException>(() => job.AddVisit(OvernightVisit, UtcNow, Today.ToDateTime(new TimeOnly(1, 0))));

        Assert.Single(job.Visits);
        Assert.Equal(0, job.Version);
    }

    [Fact]
    public void AddVisit_of_a_Visit_from_11_PM_to_1_AM_yesterday_is_fine_at_12_30_AM()
    {
        var job = NewJob(TodayVisit);

        var visit = job.AddVisit(OvernightVisit, UtcNow, Today.ToDateTime(new TimeOnly(0, 30)));

        Assert.Equal((OvernightVisit.Date, OvernightVisit.StartTime, OvernightVisit.EndTime), (visit.Date, visit.StartTime, visit.EndTime));
    }

    [Fact]
    public void UpdateVisit_to_values_that_are_already_over_throws_an_ArgumentException_and_changes_nothing()
    {
        var job = NewJob(TodayVisit);
        var visit = job.Visits.Single();

        Assert.Throws<ArgumentException>(() => job.UpdateVisit(visit.Id, PastVisit, Now));

        Assert.Equal(TodayVisit.Date, visit.Date);
        Assert.Equal(0, visit.Version);
    }

    // The 23-hour limit is gone (Design Note 3.3-T1b, decision 8): only an end equal to the start is refused.
    [Fact]
    public void AddVisit_from_9_AM_to_8_59_AM_the_next_day_is_fine()
    {
        var job = NewJob(TodayVisit);

        var visit = job.AddVisit(LaterVisit with { StartTime = new TimeOnly(9, 0), EndTime = new TimeOnly(8, 59) }, UtcNow, Now);

        Assert.Equal(new TimeOnly(8, 59), visit.EndTime);
    }

    [Fact]
    public void AddVisit_puts_the_new_Visit_after_the_others_in_the_entered_order()
    {
        var job = NewJob(TodayVisit, LaterVisit);

        var visit = job.AddVisit(LaterVisit, UtcNow, Now);

        Assert.Equal(job.Visits.Max(each => each.Position), visit.Position);
        Assert.Equal(job.Visits.Count, job.Visits.Select(each => each.Position).Distinct().Count());
    }

    [Fact]
    public void A_Visit_on_the_last_calendar_day_is_never_locked_and_can_be_changed_and_removed()
    {
        var lastDay = LaterVisit with { Date = DateOnly.MaxValue };
        var job = NewJob(TodayVisit, lastDay);
        var visit = job.Visits.Single(each => each.Date == DateOnly.MaxValue);

        job.UpdateVisit(visit.Id, lastDay with { StartTime = new TimeOnly(23, 0), EndTime = new TimeOnly(1, 0) }, Now);
        Assert.Equal(1, visit.Version);

        job.RemoveVisit(visit.Id, Now);
        Assert.DoesNotContain(job.Visits, each => each.Id == visit.Id);
    }

    private static Job NewJob(params VisitInput[] visits) =>
        Job.Create(ProviderId, CustomerId, UtcNow, Chicago, null, "Fix kitchen sink", visits);

    private static VisitInput[] Visits(int count) =>
        [.. Enumerable.Range(0, count).Select(day => TodayVisit with { Date = TodayVisit.Date.AddDays(day) })];
}