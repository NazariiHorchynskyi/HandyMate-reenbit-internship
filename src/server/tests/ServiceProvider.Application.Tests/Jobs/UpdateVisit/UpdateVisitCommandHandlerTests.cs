using NSubstitute;

using ServiceProvider.Application.Jobs;
using ServiceProvider.Application.Jobs.UpdateVisit;
using ServiceProvider.Application.Providers;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Domain.Providers;
using ServiceProvider.Tests.Shared;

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
        _job.UpdateVisit(visit.Id, Nov26Visit with { Purpose = "Fit the new tap" }, new DateTime(2026, 11, 24, 12, 0, 0)); // version 1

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
        _job.UpdateVisit(visit.Id, Nov24Visit with { Purpose = "Fit the new tap" }, new DateTime(2026, 11, 20, 12, 0, 0)); // version 1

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

    // Design Note 3.3-T1b, decisions D1 and E1: a Visit that runs past midnight stays editable until its end.
    [Fact]
    public async Task A_Visit_from_11_PM_to_1_AM_yesterday_can_be_changed_at_12_30_AM_with_its_own_date()
    {
        var overnight = new VisitInput(new DateOnly(2026, 11, 24), new TimeOnly(23, 0), new TimeOnly(1, 0), "Inspect the leak");
        _job = Job.Create(_provider.Id, Guid.NewGuid(), new DateTimeOffset(2026, 11, 24, 18, 0, 0, TimeSpan.Zero), _provider.TimeZoneId, null, "Fix kitchen sink", [overnight]);
        _repository.FindAsync(_job.Id, Arg.Any<CancellationToken>()).Returns(_job);
        var visit = _job.Visits.Single();

        // 06:30 UTC on Nov 25 is 12:30 AM in Chicago.
        var handler = new UpdateVisitCommandHandler(
            _repository, _providerRepository, _currentProvider, new FixedTimeProvider(new DateTimeOffset(2026, 11, 25, 6, 30, 0, TimeSpan.Zero)));
        var result = await handler.HandleAsync(
            new UpdateVisitCommand(_job.Id, visit.Id, new VisitCardInput(overnight.Date, overnight.StartTime, overnight.EndTime, "Check the pump"), Version: 0),
            CancellationToken.None);

        Assert.Equal(VisitChangeStatus.Saved, result.Status);
        Assert.Equal(new VisitDetails(visit.Id, overnight.Date, overnight.StartTime, overnight.EndTime, "Check the pump", 1), result.Visit);
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task A_Visit_from_11_PM_to_1_AM_yesterday_is_past_locked_at_2_AM()
    {
        // 08:00 UTC on Nov 25 is 2:00 AM in Chicago: the Visit from 11:00 PM on Nov 24 ended at 1:00 AM.
        var overnight = new VisitInput(new DateOnly(2026, 11, 24), new TimeOnly(23, 0), new TimeOnly(1, 0), "Inspect the leak");
        var twoAm = new FixedTimeProvider(new DateTimeOffset(2026, 11, 25, 8, 0, 0, TimeSpan.Zero));
        _job = Job.Create(_provider.Id, Guid.NewGuid(), new DateTimeOffset(2026, 11, 24, 8, 0, 0, TimeSpan.Zero), _provider.TimeZoneId, null, "Fix kitchen sink", [overnight, Nov26Visit]);
        _repository.FindAsync(_job.Id, Arg.Any<CancellationToken>()).Returns(_job);
        var visit = _job.Visits.Single(each => each.Date == overnight.Date);
        var handler = new UpdateVisitCommandHandler(_repository, _providerRepository, _currentProvider, twoAm);

        var result = await handler.HandleAsync(new UpdateVisitCommand(_job.Id, visit.Id, ValidInput(), Version: 0), CancellationToken.None);

        Assert.Equal(VisitChangeStatus.Invalid, result.Status);
        Assert.Equal([new JobError(JobErrorCodes.VisitPastLocked, "visitId")], result.Errors);
        Assert.Equal(0, visit.Version);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Theory]
    [InlineData(JobStatus.Canceled)]
    [InlineData(JobStatus.Completed)]
    public async Task A_Visit_of_a_Completed_or_Canceled_Job_is_job_locked_on_jobId_and_saves_nothing(JobStatus status)
    {
        Given(Nov26Visit);
        Lock(status);
        var visit = _job.Visits.Single();

        var result = await _handler.HandleAsync(new UpdateVisitCommand(_job.Id, visit.Id, ValidInput(), Version: 0), CancellationToken.None);

        Assert.Equal(VisitChangeStatus.Invalid, result.Status);
        Assert.Equal([new JobError(JobErrorCodes.JobLocked, "jobId")], result.Errors);
        Assert.Equal("Replace the valve", visit.Purpose);
        Assert.Equal(0, visit.Version);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Theory]
    [InlineData(JobStatus.Canceled)]
    [InlineData(JobStatus.Completed)]
    public async Task job_locked_comes_before_the_past_lock(JobStatus status)
    {
        // Nov 24 is yesterday in New York, so the Visit is over there; the locked Job still answers first.
        _provider = Provider.Create(Guid.NewGuid(), UtcNow, "America/New_York");
        Given(Nov24Visit);
        Lock(status);

        var result = await _handler.HandleAsync(
            new UpdateVisitCommand(_job.Id, _job.Visits.Single().Id, ValidInput(), Version: 0),
            CancellationToken.None);

        Assert.Equal(VisitChangeStatus.Invalid, result.Status);
        Assert.Equal([new JobError(JobErrorCodes.JobLocked, "jobId")], result.Errors);
    }

    [Fact]
    public async Task An_older_version_is_checked_before_job_locked()
    {
        Given(Nov26Visit);

        // Another device changed the Visit first, so it is at version 1 and a request with version 0 is the older one.
        var visit = _job.Visits.Single();
        _job.UpdateVisit(visit.Id, Nov26Visit with { Purpose = "Replace the valve again" }, JobRules.NowIn(UtcNow, _provider.TimeZoneId));
        Assert.Equal(1, visit.Version);
        Lock(JobStatus.Canceled);

        var result = await _handler.HandleAsync(
            new UpdateVisitCommand(_job.Id, visit.Id, ValidInput(), Version: 0),
            CancellationToken.None);

        Assert.Equal(VisitChangeStatus.ChangedElsewhere, result.Status);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task Invalid_input_for_a_locked_Job_is_still_a_field_error_and_loads_nothing()
    {
        Given(Nov26Visit);
        Lock(JobStatus.Canceled);

        var result = await _handler.HandleAsync(
            new UpdateVisitCommand(_job.Id, _job.Visits.Single().Id, new VisitCardInput(null, new TimeOnly(9, 0), new TimeOnly(10, 0), "Fit the new tap"), Version: 0),
            CancellationToken.None);

        Assert.Equal(VisitChangeStatus.Invalid, result.Status);
        Assert.Equal([new JobError(JobErrorCodes.VisitDateRequired, "date")], result.Errors);
        await _repository.DidNotReceiveWithAnyArgs().FindAsync(default, default);
    }

    [Fact]
    public async Task A_Visit_that_is_not_the_Jobs_is_not_found_before_job_locked()
    {
        Given(Nov26Visit);
        Lock(JobStatus.Canceled);

        var result = await _handler.HandleAsync(new UpdateVisitCommand(_job.Id, Guid.NewGuid(), ValidInput(), Version: 0), CancellationToken.None);

        Assert.Equal(VisitChangeStatus.NotFound, result.Status);
    }

    // Completes or cancels the Job the way the Domain does it, as of the handler's today in Chicago.
    private void Lock(JobStatus status)
    {
        if (status == JobStatus.Canceled)
        {
            _job.Cancel(new DateOnly(2026, 11, 24), TestDocumentDetails.Any);
        }
        else
        {
            _job.Complete(new DateOnly(2026, 11, 24));
        }
    }

    private static VisitCardInput ValidInput() => new(new DateOnly(2026, 11, 27), new TimeOnly(14, 30), new TimeOnly(16, 0), "Replace the valve");

    /// <summary>Builds the Provider's Job with these Visits and lets the repository find it.</summary>
    private void Given(params VisitInput[] visits)
    {
        // Created a day before the handler's clock: a Job can't be created with a Visit before its own day (3.1-T1b).
        _job = Job.Create(_provider.Id, Guid.NewGuid(), UtcNow.AddDays(-1), _provider.TimeZoneId, null, "Fix kitchen sink", visits);
        _repository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>())
            .Returns(call => call.Arg<Guid>() == _job.Id ? _job : null);
    }
}