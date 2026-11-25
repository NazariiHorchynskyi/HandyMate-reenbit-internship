using NSubstitute;

using ServiceProvider.Application.Jobs;
using ServiceProvider.Application.Jobs.UpdateVisit;
using ServiceProvider.Application.Providers;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Application.Tests.Jobs.UpdateVisit;

/// <summary>
/// Changing a Visit of a Job (Story 3.3, Design Note 3.3-T1a/T1b). The Job is built with <see cref="Job.Create"/>, so these
/// tests also fail until 3.1-T1b is done.
/// </summary>
public sealed class UpdateVisitCommandHandlerTests
{
    // 05:00 UTC on Nov 25 is still Nov 24 in Chicago and already Nov 25 in New York.
    private static readonly DateTimeOffset UtcNow = new(2026, 11, 25, 5, 0, 0, TimeSpan.Zero);
    private static readonly VisitInput Nov24Visit = new(new DateOnly(2026, 11, 24), new TimeOnly(9, 0), new TimeOnly(11, 30), "Inspect the leak");
    private static readonly VisitInput Nov26Visit = new(new DateOnly(2026, 11, 26), new TimeOnly(9, 0), new TimeOnly(11, 30), "Replace the valve");

    private readonly IJobRepository _repository = Substitute.For<IJobRepository>();
    private readonly IProviderRepository _providerRepository = Substitute.For<IProviderRepository>();
    private readonly ICurrentProvider _currentProvider = Substitute.For<ICurrentProvider>();
    private readonly UpdateVisitCommandHandler _handler;
    private Provider _provider = Provider.Create(Guid.NewGuid(), UtcNow, "America/Chicago");
    private Job _job = null!;

    public UpdateVisitCommandHandlerTests()
    {
        _currentProvider.ProviderId.Returns(_ => _provider.Id);
        _providerRepository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>())
            .Returns(call => call.Arg<Guid>() == _provider.Id ? _provider : null);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(true);
        _handler = new UpdateVisitCommandHandler(_repository, _providerRepository, _currentProvider, new FixedTimeProvider(UtcNow));
    }

    [Fact]
    public async Task Replaces_every_field_saves_once_and_answers_the_Visit_with_the_next_version_and_the_Job_version_unchanged()
    {
        Given(Nov26Visit);
        var visit = _job.Visits.Single();

        var result = await _handler.HandleAsync(
            new UpdateVisitCommand(
                _job.Id,
                visit.Id,
                new VisitCardInput(new DateOnly(2026, 11, 28), new TimeOnly(14, 30), new TimeOnly(16, 0), "  Fit the new tap "),
                Version: 0),
            CancellationToken.None);

        Assert.Equal(VisitChangeStatus.Saved, result.Status);
        Assert.Equal(
            new VisitDetails(visit.Id, new DateOnly(2026, 11, 28), new TimeOnly(14, 30), new TimeOnly(16, 0), "Fit the new tap", 1),
            result.Visit);
        Assert.Equal(0, _job.Version);
        await _repository.Received(1).FindAsync(_job.Id, Arg.Any<CancellationToken>());
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Invalid_input_returns_every_error_and_loads_and_saves_nothing()
    {
        Given(Nov26Visit);

        var result = await _handler.HandleAsync(
            new UpdateVisitCommand(_job.Id, _job.Visits.Single().Id, new VisitCardInput(new DateOnly(2026, 11, 23), null, new TimeOnly(8, 0), " "), 0),
            CancellationToken.None);

        Assert.Equal(VisitChangeStatus.Invalid, result.Status);
        Assert.Null(result.Visit);
        Assert.Equal(
            [
                new JobError(JobErrorCodes.VisitDateInPast, "date"),
                new JobError(JobErrorCodes.VisitStartTimeRequired, "startTime"),
                new JobError(JobErrorCodes.VisitPurposeRequired, "purpose"),
            ],
            result.Errors);
        await _repository.DidNotReceiveWithAnyArgs().FindAsync(default, default);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task A_missing_or_another_Providers_Job_is_not_found_and_saves_nothing()
    {
        Given(Nov26Visit);

        var result = await _handler.HandleAsync(
            new UpdateVisitCommand(Guid.NewGuid(), _job.Visits.Single().Id, ValidInput(), 0),
            CancellationToken.None);

        Assert.Equal(VisitChangeStatus.NotFound, result.Status);
        Assert.Null(result.Visit);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task A_Visit_that_is_not_the_Jobs_is_not_found_and_saves_nothing()
    {
        Given(Nov26Visit);

        // Another Job's Visit, or one that was deleted, is no Visit of this Job.
        var result = await _handler.HandleAsync(new UpdateVisitCommand(_job.Id, Guid.NewGuid(), ValidInput(), 0), CancellationToken.None);

        Assert.Equal(VisitChangeStatus.NotFound, result.Status);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
        Assert.Equal(Nov26Visit.Purpose, _job.Visits.Single().Purpose);
    }

    [Fact]
    public async Task An_older_version_is_changed_elsewhere_and_changes_nothing()
    {
        Given(Nov26Visit);
        var visit = _job.Visits.Single();
        _job.UpdateVisit(visit.Id, Nov26Visit with { Purpose = "Fit the new tap" }, new DateOnly(2026, 11, 24)); // version 1

        var result = await _handler.HandleAsync(new UpdateVisitCommand(_job.Id, visit.Id, ValidInput(), Version: 0), CancellationToken.None);

        Assert.Equal(VisitChangeStatus.ChangedElsewhere, result.Status);
        Assert.Equal("Fit the new tap", visit.Purpose);
        Assert.Equal(1, visit.Version);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task An_older_version_is_checked_before_the_past_lock()
    {
        // Nov 24 is yesterday in New York, so the Visit is locked there; the stale version still answers first.
        _provider = Provider.Create(Guid.NewGuid(), UtcNow, "America/New_York");
        Given(Nov24Visit);
        var visit = _job.Visits.Single();
        _job.UpdateVisit(visit.Id, Nov24Visit with { Purpose = "Fit the new tap" }, new DateOnly(2026, 11, 20)); // version 1

        var result = await _handler.HandleAsync(new UpdateVisitCommand(_job.Id, visit.Id, ValidInput(), Version: 0), CancellationToken.None);

        Assert.Equal(VisitChangeStatus.ChangedElsewhere, result.Status);
    }

    [Fact]
    public async Task A_save_that_loses_the_race_in_the_database_is_changed_elsewhere()
    {
        Given(Nov26Visit);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(false);

        var result = await _handler.HandleAsync(
            new UpdateVisitCommand(_job.Id, _job.Visits.Single().Id, ValidInput(), Version: 0),
            CancellationToken.None);

        Assert.Equal(VisitChangeStatus.ChangedElsewhere, result.Status);
        Assert.Null(result.Visit);
    }

    [Fact]
    public async Task A_Visit_dated_before_today_is_past_locked_on_visitId_and_saves_nothing()
    {
        // Nov 24 is yesterday in New York.
        _provider = Provider.Create(Guid.NewGuid(), UtcNow, "America/New_York");
        Given(Nov24Visit);
        var visit = _job.Visits.Single();

        var result = await _handler.HandleAsync(new UpdateVisitCommand(_job.Id, visit.Id, ValidInput(), Version: 0), CancellationToken.None);

        Assert.Equal(VisitChangeStatus.Invalid, result.Status);
        Assert.Equal([new JobError(JobErrorCodes.VisitPastLocked, "visitId")], result.Errors);
        Assert.Equal(Nov24Visit.Purpose, visit.Purpose);
        Assert.Equal(0, visit.Version);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Theory]
    [InlineData("America/Chicago", VisitChangeStatus.Saved)]
    [InlineData("America/New_York", VisitChangeStatus.Invalid)]
    public async Task Today_comes_from_the_Providers_saved_time_zone(string timeZoneId, VisitChangeStatus expected)
    {
        _provider = Provider.Create(Guid.NewGuid(), UtcNow, timeZoneId);
        Given(Nov24Visit);

        // Nov 24 is today in Chicago, so its Visit can still be changed, and yesterday in New York, so it is locked.
        var result = await _handler.HandleAsync(
            new UpdateVisitCommand(_job.Id, _job.Visits.Single().Id, ValidInput(), Version: 0),
            CancellationToken.None);

        Assert.Equal(expected, result.Status);
    }

    [Fact]
    public async Task A_Visit_that_overlaps_another_is_saved()
    {
        Given(Nov26Visit, Nov26Visit with { Date = new DateOnly(2026, 11, 27) });
        var visit = _job.Visits.Single(each => each.Date == new DateOnly(2026, 11, 27));

        var result = await _handler.HandleAsync(
            new UpdateVisitCommand(_job.Id, visit.Id, new VisitCardInput(Nov26Visit.Date, new TimeOnly(10, 0), new TimeOnly(12, 0), "Fit the new tap"), 0),
            CancellationToken.None);

        Assert.Equal(VisitChangeStatus.Saved, result.Status);
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    private static VisitCardInput ValidInput() => new(new DateOnly(2026, 11, 27), new TimeOnly(14, 30), new TimeOnly(16, 0), "Replace the valve");

    /// <summary>Builds the Provider's Job with these Visits and lets the repository find it.</summary>
    private void Given(params VisitInput[] visits)
    {
        _job = Job.Create(_provider.Id, Guid.NewGuid(), UtcNow, _provider.TimeZoneId, null, "Fix kitchen sink", visits);
        _repository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>())
            .Returns(call => call.Arg<Guid>() == _job.Id ? _job : null);
    }
}