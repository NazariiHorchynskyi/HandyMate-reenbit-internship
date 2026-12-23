using NSubstitute;

using ServiceProvider.Application.Jobs;
using ServiceProvider.Application.Jobs.UpdateJob;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Application.Tests.Jobs.UpdateJob;

/// <summary>
/// Editing the description and the address of a Job (Story 3.6, Design Note 3.6-T1): field validation before anything is
/// loaded, then not found, an older version, the Job rule, one save and the read back.
/// </summary>
public sealed class UpdateJobCommandHandlerTests
{
    private static readonly DateTimeOffset UtcNow = new(2026, 11, 24, 18, 0, 0, TimeSpan.Zero);
    private static readonly VisitInput Nov26Visit = new(new DateOnly(2026, 11, 26), new TimeOnly(9, 0), new TimeOnly(11, 30), "Replace the valve");
    private static readonly VisitInput Nov27Visit = new(new DateOnly(2026, 11, 27), new TimeOnly(14, 30), new TimeOnly(16, 0), "Fit the new tap");

    private readonly IJobRepository _repository = Substitute.For<IJobRepository>();
    private readonly UpdateJobCommandHandler _handler;
    private Job _job = null!;

    public UpdateJobCommandHandlerTests()
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(true);
        _handler = new UpdateJobCommandHandler(_repository);
    }

    [Fact]
    public async Task Edits_the_found_Job_saves_once_and_answers_the_Job_read_back()
    {
        Given(Nov26Visit, Nov27Visit);
        var visitsBefore = _job.Visits.Select(visit => (visit.Id, visit.Purpose, visit.Version)).ToArray();
        var readBack = ReadBack();

        var result = await _handler.HandleAsync(
            new UpdateJobCommand(_job.Id, "  Replace the water heater ", " 40  Oak Ave ", Version: 0),
            CancellationToken.None);

        Assert.Equal(JobChangeStatus.Changed, result.Status);
        Assert.Same(readBack, result.Job);
        Assert.Equal("Replace the water heater", _job.Description);
        Assert.Equal("40 Oak Ave", _job.Address);
        Assert.Equal(1, _job.Version);
        Assert.Equal(visitsBefore, _job.Visits.Select(visit => (visit.Id, visit.Purpose, visit.Version)).ToArray());
        await _repository.Received(1).FindAsync(_job.Id, Arg.Any<CancellationToken>());
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
        await _repository.Received(1).GetAsync(_job.Id, Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Invalid_fields_are_every_error_at_once_and_nothing_is_loaded()
    {
        Given(Nov26Visit);

        var result = await _handler.HandleAsync(
            new UpdateJobCommand(_job.Id, new string('d', 101), new string('a', 251), Version: 0),
            CancellationToken.None);

        Assert.Equal(JobChangeStatus.Invalid, result.Status);
        Assert.Equal(
            [
                new JobError(JobErrorCodes.DescriptionTooLong, "description"),
                new JobError(JobErrorCodes.AddressTooLong, "address"),
            ],
            result.Errors);
        await _repository.DidNotReceiveWithAnyArgs().FindAsync(default, default);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task Invalid_fields_of_a_missing_Job_are_still_invalid()
    {
        Given(Nov26Visit);

        var result = await _handler.HandleAsync(new UpdateJobCommand(Guid.NewGuid(), " ", null, Version: 0), CancellationToken.None);

        Assert.Equal(JobChangeStatus.Invalid, result.Status);
        Assert.Equal([new JobError(JobErrorCodes.DescriptionRequired, "description")], result.Errors);
    }

    [Fact]
    public async Task A_missing_or_another_Providers_Job_is_not_found_and_saves_nothing()
    {
        Given(Nov26Visit);

        var result = await _handler.HandleAsync(new UpdateJobCommand(Guid.NewGuid(), "Replace the water heater", null, Version: 0), CancellationToken.None);

        Assert.Equal(JobChangeStatus.NotFound, result.Status);
        Assert.Null(result.Job);
        Assert.Equal("Fix kitchen sink", _job.Description);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
        await _repository.DidNotReceiveWithAnyArgs().GetAsync(default, default);
    }

    [Fact]
    public async Task An_older_version_is_changed_elsewhere_and_changes_nothing()
    {
        Given(Nov26Visit);
        _job.AddVisit(Nov27Visit, UtcNow, new DateTime(2026, 11, 24, 12, 0, 0)); // version 1

        var result = await _handler.HandleAsync(new UpdateJobCommand(_job.Id, "Replace the water heater", null, Version: 0), CancellationToken.None);

        Assert.Equal(JobChangeStatus.ChangedElsewhere, result.Status);
        Assert.Equal("Fix kitchen sink", _job.Description);
        Assert.Equal("12 Main St", _job.Address);
        Assert.Equal(1, _job.Version);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task An_older_version_is_checked_before_the_Job_rule()
    {
        // A Job canceled on another device has version 1; this screen still holds version 0 and is told to reload.
        Given(Nov26Visit);
        _job.Cancel(new DateOnly(2026, 11, 24), TestDocumentDetails.Any);

        var result = await _handler.HandleAsync(new UpdateJobCommand(_job.Id, "Replace the water heater", null, Version: 0), CancellationToken.None);

        Assert.Equal(JobChangeStatus.ChangedElsewhere, result.Status);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Theory]
    [InlineData(JobStatus.Canceled, "job.locked")]
    [InlineData(JobStatus.Completed, "job.completed_locked")]
    public async Task A_Canceled_or_Completed_Job_is_locked_on_id_and_saves_nothing(JobStatus status, string code)
    {
        Given(Nov26Visit);
        Lock(status);

        var result = await _handler.HandleAsync(new UpdateJobCommand(_job.Id, "Replace the water heater", null, _job.Version), CancellationToken.None);

        Assert.Equal(JobChangeStatus.Invalid, result.Status);
        Assert.Equal([new JobError(code, "id")], result.Errors);
        Assert.Equal("Fix kitchen sink", _job.Description);
        Assert.Equal("12 Main St", _job.Address);
        Assert.Equal(1, _job.Version);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
        await _repository.DidNotReceiveWithAnyArgs().GetAsync(default, default);
    }

    [Fact]
    public async Task A_save_that_loses_the_race_in_the_database_is_changed_elsewhere()
    {
        Given(Nov26Visit);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(false);

        var result = await _handler.HandleAsync(new UpdateJobCommand(_job.Id, "Replace the water heater", null, Version: 0), CancellationToken.None);

        Assert.Equal(JobChangeStatus.ChangedElsewhere, result.Status);
        Assert.Null(result.Job);
        await _repository.DidNotReceiveWithAnyArgs().GetAsync(default, default);
    }

    [Fact]
    public async Task A_missing_address_clears_the_stored_one()
    {
        // PUT replaces the whole card: a body without an address means the Job has none (UpdateJobRequest).
        Given(Nov26Visit);
        ReadBack();

        var result = await _handler.HandleAsync(new UpdateJobCommand(_job.Id, "Fix kitchen sink", null, Version: 0), CancellationToken.None);

        Assert.Equal(JobChangeStatus.Changed, result.Status);
        Assert.Null(_job.Address);
        Assert.Equal(1, _job.Version);
    }

    [Fact]
    public async Task A_Job_deleted_on_another_device_right_after_the_save_is_not_found()
    {
        // The save went through, but the read back finds nothing: another device deleted the Job in between.
        Given(Nov26Visit);
        _repository.GetAsync(_job.Id, Arg.Any<CancellationToken>()).Returns((JobDetails?)null);

        var result = await _handler.HandleAsync(new UpdateJobCommand(_job.Id, "Replace the water heater", null, Version: 0), CancellationToken.None);

        Assert.Equal(JobChangeStatus.NotFound, result.Status);
        Assert.Null(result.Job);
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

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
            "40 Oak Ave",
            "Replace the water heater",
            [],
            1,
            CanBeDeleted: true,
            HasDraftDocuments: false,
            HasExpenses: false,
            Estimate: null);
        _repository.GetAsync(_job.Id, Arg.Any<CancellationToken>()).Returns(readBack);
        return readBack;
    }

    /// <summary>Builds the Provider's Job with these Visits and lets the repository find it.</summary>
    private void Given(params VisitInput[] visits)
    {
        _job = Job.Create(Guid.NewGuid(), Guid.NewGuid(), UtcNow, "America/Chicago", "12 Main St", "Fix kitchen sink", visits);
        _repository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>())
            .Returns(call => call.Arg<Guid>() == _job.Id ? _job : null);
    }
}