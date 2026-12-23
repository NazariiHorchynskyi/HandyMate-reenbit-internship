using NSubstitute;

using ServiceProvider.Application.Jobs;
using ServiceProvider.Application.Jobs.AddVisit;
using ServiceProvider.Application.Providers;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Domain.Providers;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Application.Tests.Jobs.AddVisit;

/// <summary>
/// Adding a Visit to a Job (Story 3.3, Design Note 3.3-T1a/T1b). The Job is built with <see cref="Job.Create"/>, so these
/// tests also fail until 3.1-T1b is done.
/// </summary>
public sealed class AddVisitCommandHandlerTests
{
    // 05:00 UTC on Nov 25 is still Nov 24 in Chicago and already Nov 25 in New York.
    private static readonly DateTimeOffset UtcNow = new(2026, 11, 25, 5, 0, 0, TimeSpan.Zero);
    private static readonly VisitInput FirstVisit = new(new DateOnly(2026, 11, 26), new TimeOnly(9, 0), new TimeOnly(11, 30), "Inspect the leak");

    private readonly IJobRepository _repository = Substitute.For<IJobRepository>();
    private readonly IProviderRepository _providerRepository = Substitute.For<IProviderRepository>();
    private readonly ICurrentProvider _currentProvider = Substitute.For<ICurrentProvider>();
    private readonly AddVisitCommandHandler _handler;
    private Provider _provider = Provider.Create(Guid.NewGuid(), UtcNow, "America/Chicago");
    private Job _job = null!;

    public AddVisitCommandHandlerTests()
    {
        _currentProvider.ProviderId.Returns(_ => _provider.Id);
        _providerRepository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>())
            .Returns(call => call.Arg<Guid>() == _provider.Id ? _provider : null);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(true);
        _handler = new AddVisitCommandHandler(_repository, _providerRepository, _currentProvider, new FixedTimeProvider(UtcNow));
    }

    [Fact]
    public async Task Adds_the_Visit_to_the_found_Job_saves_once_and_answers_the_Visit_at_version_0_with_the_Job_version_raised()
    {
        Given(FirstVisit);

        var result = await _handler.HandleAsync(
            new AddVisitCommand(_job.Id, new VisitCardInput(new DateOnly(2026, 11, 27), new TimeOnly(14, 30), new TimeOnly(16, 0), "  Replace the valve ")),
            CancellationToken.None);

        Assert.Equal(VisitChangeStatus.Saved, result.Status);
        Assert.Equal(2, _job.Visits.Count);
        var added = _job.Visits.Single(visit => visit.Date == new DateOnly(2026, 11, 27));
        Assert.Equal(
            new VisitDetails(added.Id, new DateOnly(2026, 11, 27), new TimeOnly(14, 30), new TimeOnly(16, 0), "Replace the valve", 0),
            result.Visit);
        Assert.Equal(1, _job.Version);
        await _repository.Received(1).FindAsync(_job.Id, Arg.Any<CancellationToken>());
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Invalid_input_returns_every_error_and_loads_and_saves_nothing()
    {
        Given(FirstVisit);

        var result = await _handler.HandleAsync(
            new AddVisitCommand(_job.Id, new VisitCardInput(null, new TimeOnly(9, 0), new TimeOnly(9, 0), " ")),
            CancellationToken.None);

        Assert.Equal(VisitChangeStatus.Invalid, result.Status);
        Assert.Null(result.Visit);
        Assert.Equal(
            [
                new JobError(JobErrorCodes.VisitDateRequired, "date"),
                new JobError(JobErrorCodes.VisitEndNotAfterStart, "endTime"),
                new JobError(JobErrorCodes.VisitPurposeRequired, "purpose"),
            ],
            result.Errors);
        await _repository.DidNotReceiveWithAnyArgs().FindAsync(default, default);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
        Assert.Single(_job.Visits);
    }

    [Fact]
    public async Task A_missing_or_another_Providers_Job_is_not_found_and_saves_nothing()
    {
        Given(FirstVisit);

        var result = await _handler.HandleAsync(new AddVisitCommand(Guid.NewGuid(), ValidInput()), CancellationToken.None);

        Assert.Equal(VisitChangeStatus.NotFound, result.Status);
        Assert.Null(result.Visit);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
        Assert.Single(_job.Visits);
    }

    [Fact]
    public async Task A_6th_Visit_is_too_many_visits_on_visits_and_saves_nothing()
    {
        Given(Visits(5));

        var result = await _handler.HandleAsync(new AddVisitCommand(_job.Id, ValidInput()), CancellationToken.None);

        Assert.Equal(VisitChangeStatus.Invalid, result.Status);
        Assert.Equal([new JobError(JobErrorCodes.TooManyVisits, "visits")], result.Errors);
        Assert.Equal(5, _job.Visits.Count);
        Assert.Equal(0, _job.Version);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task A_save_that_loses_the_race_in_the_database_is_changed_elsewhere()
    {
        Given(FirstVisit);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(false);

        var result = await _handler.HandleAsync(new AddVisitCommand(_job.Id, ValidInput()), CancellationToken.None);

        Assert.Equal(VisitChangeStatus.ChangedElsewhere, result.Status);
        Assert.Null(result.Visit);
    }

    [Theory]
    [InlineData("America/Chicago", VisitChangeStatus.Saved)]
    [InlineData("America/New_York", VisitChangeStatus.Invalid)]
    public async Task Today_comes_from_the_Providers_saved_time_zone(string timeZoneId, VisitChangeStatus expected)
    {
        _provider = Provider.Create(Guid.NewGuid(), UtcNow, timeZoneId);
        Given(FirstVisit);

        // Nov 24 is today in Chicago and yesterday in New York.
        var result = await _handler.HandleAsync(
            new AddVisitCommand(_job.Id, ValidInput() with { Date = new DateOnly(2026, 11, 24) }),
            CancellationToken.None);

        Assert.Equal(expected, result.Status);
        if (expected == VisitChangeStatus.Invalid)
        {
            Assert.Equal([new JobError(JobErrorCodes.VisitDateInPast, "date")], result.Errors);
        }
    }

    [Fact]
    public async Task A_Visit_that_overlaps_another_is_saved()
    {
        Given(FirstVisit);

        var result = await _handler.HandleAsync(
            new AddVisitCommand(_job.Id, new VisitCardInput(FirstVisit.Date, new TimeOnly(10, 0), new TimeOnly(12, 0), "Fit the new tap")),
            CancellationToken.None);

        Assert.Equal(VisitChangeStatus.Saved, result.Status);
        Assert.Equal(2, _job.Visits.Count);
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task A_Visit_from_11_PM_to_1_AM_yesterday_is_date_in_past_at_2_AM()
    {
        Given(FirstVisit);

        // 08:00 UTC on Nov 25 is 2:00 AM in Chicago: a Visit from 11:00 PM on Nov 24 ended at 1:00 AM.
        var handler = new AddVisitCommandHandler(
            _repository, _providerRepository, _currentProvider, new FixedTimeProvider(new DateTimeOffset(2026, 11, 25, 8, 0, 0, TimeSpan.Zero)));
        var result = await handler.HandleAsync(
            new AddVisitCommand(_job.Id, new VisitCardInput(new DateOnly(2026, 11, 24), new TimeOnly(23, 0), new TimeOnly(1, 0), "Inspect the leak")),
            CancellationToken.None);

        Assert.Equal(VisitChangeStatus.Invalid, result.Status);
        Assert.Equal([new JobError(JobErrorCodes.VisitDateInPast, "date")], result.Errors);
        Assert.Single(_job.Visits);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Theory]
    [InlineData(JobStatus.Canceled)]
    [InlineData(JobStatus.Completed)]
    public async Task A_Visit_added_to_a_Completed_or_Canceled_Job_is_job_locked_on_jobId_and_saves_nothing(JobStatus status)
    {
        Given(FirstVisit);
        Lock(status);
        var version = _job.Version;

        var result = await _handler.HandleAsync(new AddVisitCommand(_job.Id, ValidInput()), CancellationToken.None);

        Assert.Equal(VisitChangeStatus.Invalid, result.Status);
        Assert.Equal([new JobError(JobErrorCodes.JobLocked, "jobId")], result.Errors);
        Assert.Single(_job.Visits);
        Assert.Equal(version, _job.Version);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Theory]
    [InlineData(JobStatus.Canceled)]
    [InlineData(JobStatus.Completed)]
    public async Task job_locked_comes_before_too_many_visits(JobStatus status)
    {
        Given(Visits(5));
        Lock(status);

        var result = await _handler.HandleAsync(new AddVisitCommand(_job.Id, ValidInput()), CancellationToken.None);

        Assert.Equal(VisitChangeStatus.Invalid, result.Status);
        Assert.Equal([new JobError(JobErrorCodes.JobLocked, "jobId")], result.Errors);
        Assert.Equal(5, _job.Visits.Count);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task Invalid_input_for_a_locked_Job_is_still_a_field_error_and_loads_nothing()
    {
        Given(FirstVisit);
        Lock(JobStatus.Canceled);

        var result = await _handler.HandleAsync(
            new AddVisitCommand(_job.Id, new VisitCardInput(null, new TimeOnly(9, 0), new TimeOnly(10, 0), "Fit the new tap")),
            CancellationToken.None);

        Assert.Equal(VisitChangeStatus.Invalid, result.Status);
        Assert.Equal([new JobError(JobErrorCodes.VisitDateRequired, "date")], result.Errors);
        await _repository.DidNotReceiveWithAnyArgs().FindAsync(default, default);
    }

    [Fact]
    public async Task A_Visit_added_to_a_Job_moved_back_to_Active_is_saved()
    {
        Given(FirstVisit);
        Lock(JobStatus.Canceled);
        _job.MoveToActive();

        var result = await _handler.HandleAsync(new AddVisitCommand(_job.Id, ValidInput()), CancellationToken.None);

        Assert.Equal(VisitChangeStatus.Saved, result.Status);
        Assert.Equal(2, _job.Visits.Count);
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

    private static VisitInput[] Visits(int count) =>
        [.. Enumerable.Range(0, count).Select(day => FirstVisit with { Date = FirstVisit.Date.AddDays(day) })];

    /// <summary>Builds the Provider's Job with these Visits and lets the repository find it.</summary>
    private void Given(params VisitInput[] visits)
    {
        _job = Job.Create(_provider.Id, Guid.NewGuid(), UtcNow, _provider.TimeZoneId, null, "Fix kitchen sink", visits);
        _repository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>())
            .Returns(call => call.Arg<Guid>() == _job.Id ? _job : null);
    }
}