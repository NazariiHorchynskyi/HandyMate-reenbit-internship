using NSubstitute;

using ServiceProvider.Application.Jobs;
using ServiceProvider.Application.Jobs.MoveToActive;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Application.Tests.Jobs.MoveToActive;

/// <summary>
/// Moving a Canceled Job back to Active (Story 3.5, Design Note 3.5-T1a). The handler and the Job status methods are stubs, so
/// these tests fail until 3.5-T1b.
/// </summary>
public sealed class MoveToActiveCommandHandlerTests
{
    private static readonly DateTimeOffset UtcNow = new(2026, 11, 25, 5, 0, 0, TimeSpan.Zero);
    private static readonly DateOnly CanceledDay = new(2026, 11, 24);
    private static readonly VisitInput Nov26Visit = new(new DateOnly(2026, 11, 26), new TimeOnly(9, 0), new TimeOnly(11, 30), "Replace the valve");
    private static readonly VisitInput Nov27Visit = new(new DateOnly(2026, 11, 27), new TimeOnly(14, 30), new TimeOnly(16, 0), "Fit the new tap");

    private readonly IJobRepository _repository = Substitute.For<IJobRepository>();
    private readonly MoveToActiveCommandHandler _handler;
    private Job _job = null!;

    public MoveToActiveCommandHandlerTests()
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(true);
        _handler = new MoveToActiveCommandHandler(_repository);
    }

    [Fact]
    public async Task Moves_the_found_Canceled_Job_to_Active_saves_once_and_answers_the_Job_read_back()
    {
        Given(Nov26Visit, Nov27Visit);
        _job.Cancel(CanceledDay, TestDocumentDetails.Any);
        var readBack = ReadBack();

        var result = await _handler.HandleAsync(new MoveToActiveCommand(_job.Id, _job.Version), CancellationToken.None);

        Assert.Equal(JobChangeStatus.Changed, result.Status);
        Assert.Same(readBack, result.Job);
        Assert.Equal(JobStatus.Active, _job.Status);
        Assert.Null(_job.CanceledOn);
        Assert.Equal(2, _job.Version);
        Assert.Equal(2, _job.Visits.Count);
        await _repository.Received(1).FindAsync(_job.Id, Arg.Any<CancellationToken>());
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
        await _repository.Received(1).GetAsync(_job.Id, Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task A_missing_or_another_Providers_Job_is_not_found_and_saves_nothing()
    {
        Given(Nov26Visit);
        _job.Cancel(CanceledDay, TestDocumentDetails.Any);

        var result = await _handler.HandleAsync(new MoveToActiveCommand(Guid.NewGuid(), Version: 1), CancellationToken.None);

        Assert.Equal(JobChangeStatus.NotFound, result.Status);
        Assert.Null(result.Job);
        Assert.Equal(JobStatus.Canceled, _job.Status);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
        await _repository.DidNotReceiveWithAnyArgs().GetAsync(default, default);
    }

    [Fact]
    public async Task An_older_version_is_changed_elsewhere_and_changes_nothing()
    {
        Given(Nov26Visit);
        _job.Cancel(CanceledDay, TestDocumentDetails.Any); // version 1

        var result = await _handler.HandleAsync(new MoveToActiveCommand(_job.Id, Version: 0), CancellationToken.None);

        Assert.Equal(JobChangeStatus.ChangedElsewhere, result.Status);
        Assert.Equal(JobStatus.Canceled, _job.Status);
        Assert.Equal(CanceledDay, _job.CanceledOn);
        Assert.Equal(1, _job.Version);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task An_older_version_is_checked_before_the_Job_rule()
    {
        // The Job is Active again after another device moved it; this screen still holds the version of the Canceled Job.
        Given(Nov26Visit);
        _job.Cancel(CanceledDay, TestDocumentDetails.Any);
        _job.MoveToActive(); // version 2

        var result = await _handler.HandleAsync(new MoveToActiveCommand(_job.Id, Version: 1), CancellationToken.None);

        Assert.Equal(JobChangeStatus.ChangedElsewhere, result.Status);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task An_Active_Job_is_not_canceled_on_id_and_saves_nothing()
    {
        Given(Nov26Visit);

        var result = await _handler.HandleAsync(new MoveToActiveCommand(_job.Id, Version: 0), CancellationToken.None);

        Assert.Equal(JobChangeStatus.Invalid, result.Status);
        Assert.Equal([new JobError(JobErrorCodes.NotCanceled, "id")], result.Errors);
        Assert.Equal(0, _job.Version);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
        await _repository.DidNotReceiveWithAnyArgs().GetAsync(default, default);
    }

    [Fact]
    public async Task A_Completed_Job_is_not_canceled_on_id_and_saves_nothing()
    {
        Given(Nov26Visit);
        _job.Complete(CanceledDay);

        var result = await _handler.HandleAsync(new MoveToActiveCommand(_job.Id, _job.Version), CancellationToken.None);

        Assert.Equal(JobChangeStatus.Invalid, result.Status);
        Assert.Equal([new JobError(JobErrorCodes.NotCanceled, "id")], result.Errors);
        Assert.Equal(JobStatus.Completed, _job.Status);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
        await _repository.DidNotReceiveWithAnyArgs().GetAsync(default, default);
    }

    [Fact]
    public async Task A_save_that_loses_the_race_in_the_database_is_changed_elsewhere()
    {
        Given(Nov26Visit);
        _job.Cancel(CanceledDay, TestDocumentDetails.Any);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(false);

        var result = await _handler.HandleAsync(new MoveToActiveCommand(_job.Id, _job.Version), CancellationToken.None);

        Assert.Equal(JobChangeStatus.ChangedElsewhere, result.Status);
        Assert.Null(result.Job);
        await _repository.DidNotReceiveWithAnyArgs().GetAsync(default, default);
    }

    // What the repository reads back after the save; the Customer name shows that the answer comes from the read.
    private JobDetails ReadBack()
    {
        var readBack = new JobDetails(
            _job.Id,
            JobStatus.Active,
            _job.CreatedOn,
            null,
            null,
            new JobCustomer(_job.CustomerId, "Read back", "read@example.com", null),
            _job.Address,
            _job.Description,
            [],
            2,
            CanBeDeleted: true,
            HasDraftDocuments: false,
            HasExpenses: false,
            Estimate: null);
        _repository.GetAsync(_job.Id, Arg.Any<CancellationToken>()).Returns(readBack);
        return readBack;
    }

    /// <summary>Builds a Job with these Visits and lets the repository find it.</summary>
    private void Given(params VisitInput[] visits)
    {
        // Created a day before the handler's clock: a Job can't be created with a Visit before its own day (a Job.Create rule).
        _job = Job.Create(Guid.NewGuid(), Guid.NewGuid(), UtcNow.AddDays(-1), "America/Chicago", null, "Fix kitchen sink", visits);
        _repository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>())
            .Returns(call => call.Arg<Guid>() == _job.Id ? _job : null);
    }
}