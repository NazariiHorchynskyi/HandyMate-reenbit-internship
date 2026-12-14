using System.Globalization;

using ServiceProvider.Domain.Jobs;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Domain.Tests.Jobs;

/// <summary>The Job entity and its Visits (Story 3.1, Design Note 3.1-T1a/T1b).</summary>
public sealed class JobTests
{
    private const string Chicago = "America/Chicago";

    // U+2028 (Unicode line separator): a line break that is neither CR nor LF.
    private const string LineSeparator = "\u2028";

    // U+0301 (combining acute accent): "e" followed by it is one letter, é, once put in Unicode form C.
    private const string CombiningAcute = "\u0301";

    private static readonly Guid ProviderId = Guid.NewGuid();
    private static readonly Guid CustomerId = Guid.NewGuid();
    private static readonly DateTimeOffset UtcNow = new(2026, 11, 24, 18, 0, 0, TimeSpan.Zero);
    private static readonly VisitInput FirstVisit = new(new DateOnly(2026, 11, 25), new TimeOnly(9, 0), new TimeOnly(11, 30), "  Inspect the leak ");
    private static readonly VisitInput SecondVisit = new(new DateOnly(2026, 11, 26), new TimeOnly(14, 30), new TimeOnly(16, 0), "Replace #2 valve");

    [Fact]
    public void Create_sets_the_Provider_the_Customer_the_cleaned_fields_status_Active_and_version_0()
    {
        var job = Job.Create(ProviderId, CustomerId, UtcNow, Chicago, " 12  Main St, Apt #4 ", "  Fix kitchen sink ", [FirstVisit, SecondVisit]);

        Assert.NotEqual(Guid.Empty, job.Id);
        Assert.Equal(ProviderId, job.ProviderId);
        Assert.Equal(CustomerId, job.CustomerId);
        Assert.Equal("12 Main St, Apt #4", job.Address);
        Assert.Equal("Fix kitchen sink", job.Description);
        Assert.Equal(JobStatus.Active, job.Status);
        Assert.Equal(new DateOnly(2026, 11, 24), job.CreatedOn);
        Assert.Equal(0, job.Version);
    }

    // BUG-020: the Jobs list orders by the creation time in the id, so every Job must get a version-7 id made at its
    // creation. This test fails if Create stops making one.
    [Fact]
    public void Create_makes_a_version_7_id_that_carries_the_moment_of_creation()
    {
        var createdAt = UtcNow.AddMilliseconds(345);

        var job = Job.Create(ProviderId, CustomerId, createdAt, Chicago, null, "Fix kitchen sink", [FirstVisit]);

        Assert.Equal(7, job.Id.Version);
        Assert.Equal(createdAt, GuidV7.TimeOf(job.Id));
    }

    [Fact]
    public void Create_adds_every_Visit_with_its_trimmed_purpose()
    {
        var job = Job.Create(ProviderId, CustomerId, UtcNow, Chicago, null, "Fix kitchen sink", [FirstVisit, SecondVisit]);

        Assert.Equal(
            [
                (new DateOnly(2026, 11, 25), new TimeOnly(9, 0), new TimeOnly(11, 30), "Inspect the leak"),
                (new DateOnly(2026, 11, 26), new TimeOnly(14, 30), new TimeOnly(16, 0), "Replace #2 valve"),
            ],
            job.Visits.Select(visit => (visit.Date, visit.StartTime, visit.EndTime, visit.Purpose)));
    }

    [Fact]
    public void Each_Visit_keeps_its_index_in_the_input_as_its_Position()
    {
        var job = Job.Create(ProviderId, CustomerId, UtcNow, Chicago, null, "Fix kitchen sink", [SecondVisit, FirstVisit, SecondVisit]);

        Assert.Equal(
            [(SecondVisit.Date, 0), (FirstVisit.Date, 1), (SecondVisit.Date, 2)],
            job.Visits.Select(visit => (visit.Date, visit.Position)));
    }

    [Fact]
    public void Each_Visit_has_its_own_id_and_the_Jobs_id_and_no_public_constructor()
    {
        var job = Job.Create(ProviderId, CustomerId, UtcNow, Chicago, null, "Fix kitchen sink", [FirstVisit, SecondVisit]);

        Assert.All(job.Visits, visit => Assert.Equal(job.Id, visit.JobId));
        Assert.All(job.Visits, visit => Assert.NotEqual(Guid.Empty, visit.Id));
        Assert.Equal(job.Visits.Count, job.Visits.Select(visit => visit.Id).Distinct().Count());
        Assert.Empty(typeof(Visit).GetConstructors());
    }

    // 05:00 UTC on Nov 25 is 23:00 on Nov 24 in Chicago (UTC-6) and 00:00 on Nov 25 in New York (UTC-5). A zone outside
    // the US list (an old sign-up) still gives a date. In summer Chicago is UTC-5: 04:30 UTC on Jul 1 is 23:30 on Jun 30.
    [Theory]
    [InlineData("2026-11-25T05:00:00Z", "America/Chicago", "2026-11-24")]
    [InlineData("2026-11-25T05:00:00Z", "America/New_York", "2026-11-25")]
    [InlineData("2026-11-25T05:00:00Z", "Europe/Kyiv", "2026-11-25")]
    [InlineData("2026-07-01T04:30:00Z", "America/Chicago", "2026-06-30")]
    public void CreatedOn_is_the_day_in_the_Providers_time_zone(string utcNow, string timeZoneId, string expectedDate)
    {
        var time = DateTimeOffset.Parse(utcNow, CultureInfo.InvariantCulture);

        var job = Job.Create(ProviderId, CustomerId, time, timeZoneId, null, "Fix kitchen sink", [FirstVisit]);

        Assert.Equal(DateOnly.Parse(expectedDate, CultureInfo.InvariantCulture), job.CreatedOn);
    }

    [Fact]
    public void The_description_is_stored_in_Unicode_form_C()
    {
        var job = Job.Create(ProviderId, CustomerId, UtcNow, Chicago, null, "Cafe" + CombiningAcute + " counter", [FirstVisit]);

        Assert.Equal("Café counter", job.Description);
    }

    [Fact]
    public void The_purpose_is_stored_in_Unicode_form_C()
    {
        var job = Job.Create(ProviderId, CustomerId, UtcNow, Chicago, null, "Fix kitchen sink", [FirstVisit with { Purpose = "Cafe" + CombiningAcute + " visit" }]);

        Assert.Equal("Café visit", Assert.Single(job.Visits).Purpose);
    }

    [Fact]
    public void Line_breaks_at_either_end_are_trimmed_from_the_description_and_the_purpose()
    {
        var job = Job.Create(
            ProviderId, CustomerId, UtcNow, Chicago, null, "\nFix kitchen sink\r\n", [FirstVisit with { Purpose = LineSeparator + "Inspect the leak\n" }]);

        Assert.Equal("Fix kitchen sink", job.Description);
        Assert.Equal("Inspect the leak", Assert.Single(job.Visits).Purpose);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void An_empty_address_is_none(string? address)
    {
        var job = Job.Create(ProviderId, CustomerId, UtcNow, Chicago, address, "Fix kitchen sink", [FirstVisit]);

        Assert.Null(job.Address);
    }

    [Fact]
    public void Create_with_5_Visits_is_fine()
    {
        var job = Job.Create(ProviderId, CustomerId, UtcNow, Chicago, null, "Fix kitchen sink", Visits(5));

        Assert.Equal(5, job.Visits.Count);
    }

    [Fact]
    public void Create_requires_a_Provider_a_Customer_and_a_UTC_time()
    {
        Assert.Throws<ArgumentException>(() =>
            Job.Create(Guid.Empty, CustomerId, UtcNow, Chicago, null, "Fix kitchen sink", [FirstVisit]));
        Assert.Throws<ArgumentException>(() =>
            Job.Create(ProviderId, Guid.Empty, UtcNow, Chicago, null, "Fix kitchen sink", [FirstVisit]));
        Assert.Throws<ArgumentException>(() => Job.Create(
            ProviderId, CustomerId, new DateTimeOffset(2026, 11, 24, 12, 0, 0, TimeSpan.FromHours(-6)), Chicago, null, "Fix kitchen sink", [FirstVisit]));
    }

    [Theory]
    [InlineData("Mars/Olympus_Mons")]
    [InlineData("")]
    [InlineData("   ")]
    public void An_unknown_time_zone_throws_an_ArgumentException(string timeZoneId)
    {
        Assert.Throws<ArgumentException>(() =>
            Job.Create(ProviderId, CustomerId, UtcNow, timeZoneId, null, "Fix kitchen sink", [FirstVisit]));
    }

    public static TheoryData<string?, string, VisitInput[]> BrokenRules => new()
    {
        { null, "", [FirstVisit] },
        { null, "   ", [FirstVisit] },
        { null, new string('d', 101), [FirstVisit] },
        { null, "Fix\nsink", [FirstVisit] },
        { null, "Fix\rsink", [FirstVisit] },
        { new string('a', 251), "Fix kitchen sink", [FirstVisit] },
        { "12 Main St @ the back", "Fix kitchen sink", [FirstVisit] },
        { null, "Fix kitchen sink", [] },
        { null, "Fix kitchen sink", Visits(6) },
        { null, "Fix kitchen sink", [FirstVisit with { Purpose = " " }] },
        { null, "Fix kitchen sink", [FirstVisit with { Purpose = new string('p', 101) }] },
        { null, "Fix kitchen sink", [FirstVisit with { Purpose = "Inspect" + LineSeparator + "the leak" }] },
        { null, "Fix kitchen sink", [FirstVisit with { EndTime = FirstVisit.StartTime }] },
        { null, "Fix kitchen sink", [FirstVisit with { Date = new DateOnly(2026, 11, 23) }] },
    };

    // UtcNow is Nov 24 in Chicago, so a Visit on Nov 23 is before CreatedOn (decision E2).
    [Theory]
    [MemberData(nameof(BrokenRules))]
    public void A_broken_rule_throws_an_ArgumentException(string? address, string description, VisitInput[] visits)
    {
        Assert.Throws<ArgumentException>(() =>
            Job.Create(ProviderId, CustomerId, UtcNow, Chicago, address, description, visits));
    }

    // UtcNow is Nov 24 in Chicago: a Visit on CreatedOn itself is today, not in the past (decision E2).
    [Fact]
    public void A_Visit_on_CreatedOn_is_accepted()
    {
        var job = Job.Create(
            ProviderId, CustomerId, UtcNow, Chicago, null, "Fix kitchen sink", [FirstVisit with { Date = new DateOnly(2026, 11, 24) }]);

        Assert.Equal(job.CreatedOn, Assert.Single(job.Visits).Date);
    }

    // No 23-hour limit (Design Note 3.3-T1b, decision 8): only an end equal to the start is refused.
    [Fact]
    public void A_Visit_from_9_AM_to_8_59_AM_is_accepted()
    {
        var job = Job.Create(
            ProviderId, CustomerId, UtcNow, Chicago, null, "Fix kitchen sink", [FirstVisit with { StartTime = new TimeOnly(9, 0), EndTime = new TimeOnly(8, 59) }]);

        Assert.Equal(new TimeOnly(8, 59), Assert.Single(job.Visits).EndTime);
    }

    // One rule with an added Visit (Design Note 3.3-T1b): a Visit from 11:00 PM yesterday to 1:00 AM is not over until 1:00 AM.
    [Fact]
    public void A_Visit_from_11_PM_yesterday_to_1_AM_is_accepted_at_12_30_AM_and_refused_at_1_AM()
    {
        var overnight = FirstVisit with { Date = new DateOnly(2026, 11, 24), StartTime = new TimeOnly(23, 0), EndTime = new TimeOnly(1, 0) };

        // 06:30 and 07:00 UTC on Nov 25 are 12:30 AM and 1:00 AM in Chicago.
        var job = Job.Create(ProviderId, CustomerId, new DateTimeOffset(2026, 11, 25, 6, 30, 0, TimeSpan.Zero), Chicago, null, "Fix kitchen sink", [overnight]);
        Assert.Equal(new DateOnly(2026, 11, 25), job.CreatedOn);
        Assert.Throws<ArgumentException>(() =>
            Job.Create(ProviderId, CustomerId, new DateTimeOffset(2026, 11, 25, 7, 0, 0, TimeSpan.Zero), Chicago, null, "Fix kitchen sink", [overnight]));
    }

    // An end earlier than the start means the next day (decision F): one Visit, stored as given, on its start day.
    [Fact]
    public void A_Visit_from_11_PM_to_1_AM_is_stored_as_given()
    {
        var job = Job.Create(
            ProviderId, CustomerId, UtcNow, Chicago, null, "Fix kitchen sink", [FirstVisit with { StartTime = new TimeOnly(23, 0), EndTime = new TimeOnly(1, 0) }]);

        var visit = Assert.Single(job.Visits);
        Assert.Equal((new DateOnly(2026, 11, 25), new TimeOnly(23, 0), new TimeOnly(1, 0)), (visit.Date, visit.StartTime, visit.EndTime));
    }

    // Passes with the stub already: the isolation filter and the save guard apply to every IProviderOwned type.
    [Fact]
    public void A_Job_belongs_to_one_Provider()
    {
        Assert.True(typeof(IProviderOwned).IsAssignableFrom(typeof(Job)));
    }

    private static VisitInput[] Visits(int count) =>
        [.. Enumerable.Range(0, count).Select(day => FirstVisit with { Date = FirstVisit.Date.AddDays(day) })];
}