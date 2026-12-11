using NSubstitute;

using ServiceProvider.Application.Jobs.ListJobs;
using ServiceProvider.Application.Providers;
using ServiceProvider.Application.Providers.GetProvider;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Tests.Jobs.ListJobs;

/// <summary>
/// Listing the Jobs (Story 3.7, Design Note 3.7-T1): the handler turns the clock and the Provider's time zone into the
/// local now and today, and returns the reader's rows.
/// </summary>
public sealed class ListJobsQueryHandlerTests
{
    // 07:30 UTC on Nov 30 is still 11:30 PM on Nov 29 in Los Angeles.
    private static readonly DateTimeOffset UtcNow = new(2026, 11, 30, 7, 30, 0, TimeSpan.Zero);
    private static readonly Guid ProviderId = Guid.NewGuid();

    private readonly IJobListReader _reader = Substitute.For<IJobListReader>();
    private readonly IProviderReader _providerReader = Substitute.For<IProviderReader>();
    private readonly ICurrentProvider _currentProvider = Substitute.For<ICurrentProvider>();
    private readonly ListJobsQueryHandler _handler;

    public ListJobsQueryHandlerTests()
    {
        _currentProvider.ProviderId.Returns(ProviderId);
        _providerReader.FindTimeZoneAsync(ProviderId, Arg.Any<CancellationToken>()).Returns("America/Los_Angeles");
        _handler = new ListJobsQueryHandler(_reader, _providerReader, _currentProvider, new FixedTimeProvider(UtcNow));
    }

    [Fact]
    public async Task Today_and_the_local_now_follow_the_Providers_time_zone_not_UTC()
    {
        _reader.ListAsync(Arg.Any<DateTime>(), Arg.Any<CancellationToken>()).Returns([]);

        var list = await _handler.HandleAsync(new ListJobsQuery(), CancellationToken.None);

        Assert.Equal(new DateOnly(2026, 11, 29), list.Today);
        Assert.Empty(list.Items);
        await _reader.Received(1).ListAsync(new DateTime(2026, 11, 29, 23, 30, 0), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Returns_the_readers_rows_unchanged()
    {
        IReadOnlyList<JobListItem> rows =
        [
            new JobListItem(
                Guid.NewGuid(),
                "Fix kitchen sink",
                JobStatus.Active,
                "12 Main St",
                "Anna Rivers",
                ["5552345678"],
                new JobListVisit(new DateOnly(2026, 11, 30), new TimeOnly(8, 0), new TimeOnly(9, 0), "Inspect the leak"),
                null,
                null,
                null,
                false,
                true),
            new JobListItem(Guid.NewGuid(), "Mow the lawn", JobStatus.Canceled, null, "Bob Stone", [], null, null, null, new DateOnly(2026, 11, 27), true, false),
        ];
        _reader.ListAsync(Arg.Any<DateTime>(), Arg.Any<CancellationToken>()).Returns(rows);

        var list = await _handler.HandleAsync(new ListJobsQuery(), CancellationToken.None);

        Assert.Same(rows, list.Items);
        Assert.Equal([(false, true), (true, false)], list.Items.Select(row => (row.HasEstimate, row.HasInvoice)));
    }

    [Fact]
    public async Task Nobody_signed_in_is_a_bug_and_reads_nothing()
    {
        _currentProvider.ProviderId.Returns((Guid?)null);

        await Assert.ThrowsAsync<InvalidOperationException>(() => _handler.HandleAsync(new ListJobsQuery(), CancellationToken.None));
        await _reader.DidNotReceiveWithAnyArgs().ListAsync(default, default);
    }

    [Fact]
    public async Task A_missing_Provider_is_a_bug_and_reads_nothing()
    {
        _providerReader.FindTimeZoneAsync(ProviderId, Arg.Any<CancellationToken>()).Returns((string?)null);

        await Assert.ThrowsAsync<InvalidOperationException>(() => _handler.HandleAsync(new ListJobsQuery(), CancellationToken.None));
        await _reader.DidNotReceiveWithAnyArgs().ListAsync(default, default);
    }

    [Fact]
    public void The_row_ToString_shows_the_id_only_and_a_Visit_shows_no_purpose()
    {
        var id = Guid.NewGuid();
        var visit = new JobListVisit(new DateOnly(2026, 11, 30), new TimeOnly(8, 0), new TimeOnly(9, 0), "Inspect the leak");
        var row = new JobListItem(id, "Fix kitchen sink", JobStatus.Active, "12 Main St", "Zorvan Pellicott", ["5552345678"], visit, null, null, null, false, true);

        Assert.Equal($"JobListItem {{ Id = {id} }}", row.ToString());
        Assert.DoesNotContain("leak", visit.ToString(), StringComparison.Ordinal);
    }
}