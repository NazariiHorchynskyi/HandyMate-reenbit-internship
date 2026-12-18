using NSubstitute;

using ServiceProvider.Application.Jobs;
using ServiceProvider.Application.Jobs.DeleteJob;
using ServiceProvider.Application.Realtime;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Tests.Jobs.DeleteJob;

/// <summary>
/// Deleting a Job (Story 3.6, Design Note 3.6-T1): not found, then the Job rules (the status lock, then the delete guard),
/// then one removal and one save. No version (decision D2).
/// </summary>
public sealed partial class DeleteJobCommandHandlerTests
{
    private static readonly DateTimeOffset UtcNow = new(2026, 11, 24, 18, 0, 0, TimeSpan.Zero);
    private static readonly VisitInput Nov26Visit = new(new DateOnly(2026, 11, 26), new TimeOnly(9, 0), new TimeOnly(11, 30), "Replace the valve");
    private static readonly VisitInput Nov27Visit = new(new DateOnly(2026, 11, 27), new TimeOnly(14, 30), new TimeOnly(16, 0), "Fit the new tap");

    private readonly IJobRepository _repository = Substitute.For<IJobRepository>();
    private readonly IRealtimePublisher _realtime = Substitute.For<IRealtimePublisher>();
    private readonly DeleteJobCommandHandler _handler;
    private Job _job = null!;

    public DeleteJobCommandHandlerTests()
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(true);
        _handler = new DeleteJobCommandHandler(_repository, _realtime);
    }

    [Fact]
    public async Task Removes_the_found_Job_once_and_saves_once()
    {
        Given(Nov26Visit, Nov27Visit);

        var result = await _handler.HandleAsync(new DeleteJobCommand(_job.Id), CancellationToken.None);

        Assert.Equal(JobDeleteStatus.Deleted, result.Status);
        Assert.Empty(result.Errors);
        await _repository.Received(1).FindAsync(_job.Id, Arg.Any<CancellationToken>());
        _repository.Received(1).Remove(_job);
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task A_missing_already_deleted_or_another_Providers_Job_is_not_found_and_removes_nothing()
    {
        Given(Nov26Visit);

        var result = await _handler.HandleAsync(new DeleteJobCommand(Guid.NewGuid()), CancellationToken.None);

        Assert.Equal(JobDeleteStatus.NotFound, result.Status);
        _repository.DidNotReceiveWithAnyArgs().Remove(default!);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Theory]
    [InlineData(JobStatus.Canceled, "job.locked")]
    [InlineData(JobStatus.Completed, "job.completed_locked")]
    public async Task A_Canceled_or_Completed_Job_is_locked_on_id_and_removes_nothing(JobStatus status, string code)
    {
        Given(Nov26Visit);
        if (status == JobStatus.Canceled)
        {
            _job.Cancel(new DateOnly(2026, 11, 24));
        }
        else
        {
            _job.Complete(new DateOnly(2026, 11, 24));
        }

        var result = await _handler.HandleAsync(new DeleteJobCommand(_job.Id), CancellationToken.None);

        Assert.Equal(JobDeleteStatus.Invalid, result.Status);
        Assert.Equal([new JobError(code, "id")], result.Errors);
        _repository.DidNotReceiveWithAnyArgs().Remove(default!);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task A_save_that_loses_the_race_in_the_database_is_changed_elsewhere()
    {
        Given(Nov26Visit);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(false);

        var result = await _handler.HandleAsync(new DeleteJobCommand(_job.Id), CancellationToken.None);

        Assert.Equal(JobDeleteStatus.ChangedElsewhere, result.Status);
        _repository.Received(1).Remove(_job);
    }

    /// <summary>Builds the Provider's Job with these Visits and lets the repository find it.</summary>
    private void Given(params VisitInput[] visits)
    {
        _job = Job.Create(Guid.NewGuid(), Guid.NewGuid(), UtcNow, "America/Chicago", null, "Fix kitchen sink", visits);
        _repository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>())
            .Returns(call => call.Arg<Guid>() == _job.Id ? _job : null);
    }
}