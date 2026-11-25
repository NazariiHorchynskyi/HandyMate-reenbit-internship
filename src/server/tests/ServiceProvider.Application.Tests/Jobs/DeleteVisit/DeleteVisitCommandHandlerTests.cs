using NSubstitute;

using ServiceProvider.Application.Jobs;
using ServiceProvider.Application.Jobs.DeleteVisit;
using ServiceProvider.Application.Providers;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Application.Tests.Jobs.DeleteVisit;

/// <summary>
/// Deleting a Visit of a Job (Story 3.3, Design Note 3.3-T1a/T1b). The Job is built with <see cref="Job.Create"/>, so these
/// tests also fail until 3.1-T1b is done.
/// </summary>
public sealed class DeleteVisitCommandHandlerTests
{
    // 05:00 UTC on Nov 25 is still Nov 24 in Chicago and already Nov 25 in New York.
    private static readonly DateTimeOffset UtcNow = new(2026, 11, 25, 5, 0, 0, TimeSpan.Zero);
    private static readonly VisitInput Nov24Visit = new(new DateOnly(2026, 11, 24), new TimeOnly(9, 0), new TimeOnly(11, 30), "Inspect the leak");
    private static readonly VisitInput Nov26Visit = new(new DateOnly(2026, 11, 26), new TimeOnly(9, 0), new TimeOnly(11, 30), "Replace the valve");
    private static readonly VisitInput Nov27Visit = new(new DateOnly(2026, 11, 27), new TimeOnly(14, 30), new TimeOnly(16, 0), "Fit the new tap");

    private readonly IJobRepository _repository = Substitute.For<IJobRepository>();
    private readonly IProviderRepository _providerRepository = Substitute.For<IProviderRepository>();
    private readonly ICurrentProvider _currentProvider = Substitute.For<ICurrentProvider>();
    private readonly DeleteVisitCommandHandler _handler;
    private Provider _provider = Provider.Create(Guid.NewGuid(), UtcNow, "America/Chicago");
    private Job _job = null!;

    public DeleteVisitCommandHandlerTests()
    {
        _currentProvider.ProviderId.Returns(_ => _provider.Id);
        _providerRepository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>())
            .Returns(call => call.Arg<Guid>() == _provider.Id ? _provider : null);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(true);
        _handler = new DeleteVisitCommandHandler(_repository, _providerRepository, _currentProvider, new FixedTimeProvider(UtcNow));
    }

    [Fact]
    public async Task Removes_the_Visit_from_the_found_Job_saves_once_and_raises_the_Job_version()
    {
        Given(Nov26Visit, Nov27Visit);
        var removed = _job.Visits.Single(visit => visit.Date == Nov27Visit.Date);

        var result = await _handler.HandleAsync(new DeleteVisitCommand(_job.Id, removed.Id), CancellationToken.None);

        Assert.Equal(VisitDeleteStatus.Deleted, result.Status);
        Assert.DoesNotContain(_job.Visits, visit => visit.Id == removed.Id);
        Assert.Single(_job.Visits);
        Assert.Equal(1, _job.Version);
        await _repository.Received(1).FindAsync(_job.Id, Arg.Any<CancellationToken>());
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task A_missing_or_another_Providers_Job_is_not_found_and_saves_nothing()
    {
        Given(Nov26Visit, Nov27Visit);

        var result = await _handler.HandleAsync(new DeleteVisitCommand(Guid.NewGuid(), _job.Visits[0].Id), CancellationToken.None);

        Assert.Equal(VisitDeleteStatus.NotFound, result.Status);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
        Assert.Equal(2, _job.Visits.Count);
    }

    [Fact]
    public async Task A_Visit_that_is_not_the_Jobs_is_not_found_and_saves_nothing()
    {
        Given(Nov26Visit, Nov27Visit);

        // Another Job's Visit, or one that was already deleted, is no Visit of this Job.
        var result = await _handler.HandleAsync(new DeleteVisitCommand(_job.Id, Guid.NewGuid()), CancellationToken.None);

        Assert.Equal(VisitDeleteStatus.NotFound, result.Status);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
        Assert.Equal(2, _job.Visits.Count);
        Assert.Equal(0, _job.Version);
    }

    [Fact]
    public async Task The_only_Visit_is_visits_required_on_visits_and_saves_nothing()
    {
        Given(Nov26Visit);

        var result = await _handler.HandleAsync(new DeleteVisitCommand(_job.Id, _job.Visits.Single().Id), CancellationToken.None);

        Assert.Equal(VisitDeleteStatus.Invalid, result.Status);
        Assert.Equal([new JobError(JobErrorCodes.VisitsRequired, "visits")], result.Errors);
        Assert.Single(_job.Visits);
        Assert.Equal(0, _job.Version);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task A_Visit_dated_before_today_is_past_locked_on_visitId_and_saves_nothing()
    {
        // Nov 24 is yesterday in New York.
        _provider = Provider.Create(Guid.NewGuid(), UtcNow, "America/New_York");
        Given(Nov24Visit, Nov27Visit);
        var past = _job.Visits.Single(visit => visit.Date == Nov24Visit.Date);

        var result = await _handler.HandleAsync(new DeleteVisitCommand(_job.Id, past.Id), CancellationToken.None);

        Assert.Equal(VisitDeleteStatus.Invalid, result.Status);
        Assert.Equal([new JobError(JobErrorCodes.VisitPastLocked, "visitId")], result.Errors);
        Assert.Equal(2, _job.Visits.Count);
        Assert.Equal(0, _job.Version);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task A_save_that_loses_the_race_in_the_database_is_changed_elsewhere()
    {
        Given(Nov26Visit, Nov27Visit);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(false);

        var result = await _handler.HandleAsync(new DeleteVisitCommand(_job.Id, _job.Visits[0].Id), CancellationToken.None);

        Assert.Equal(VisitDeleteStatus.ChangedElsewhere, result.Status);
    }

    [Theory]
    [InlineData("America/Chicago", VisitDeleteStatus.Deleted)]
    [InlineData("America/New_York", VisitDeleteStatus.Invalid)]
    public async Task Today_comes_from_the_Providers_saved_time_zone(string timeZoneId, VisitDeleteStatus expected)
    {
        _provider = Provider.Create(Guid.NewGuid(), UtcNow, timeZoneId);
        Given(Nov24Visit, Nov27Visit);
        var visit = _job.Visits.Single(each => each.Date == Nov24Visit.Date);

        // Nov 24 is today in Chicago, so its Visit can still be deleted, and yesterday in New York, so it is locked.
        var result = await _handler.HandleAsync(new DeleteVisitCommand(_job.Id, visit.Id), CancellationToken.None);

        Assert.Equal(expected, result.Status);
    }

    /// <summary>Builds the Provider's Job with these Visits and lets the repository find it.</summary>
    private void Given(params VisitInput[] visits)
    {
        _job = Job.Create(_provider.Id, Guid.NewGuid(), UtcNow, _provider.TimeZoneId, null, "Fix kitchen sink", visits);
        _repository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>())
            .Returns(call => call.Arg<Guid>() == _job.Id ? _job : null);
    }
}