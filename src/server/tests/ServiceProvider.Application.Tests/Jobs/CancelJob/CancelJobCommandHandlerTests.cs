using NSubstitute;

using ServiceProvider.Application.Customers;
using ServiceProvider.Application.Jobs;
using ServiceProvider.Application.Jobs.CancelJob;
using ServiceProvider.Application.Providers;
using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Domain.Providers;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Application.Tests.Jobs.CancelJob;

/// <summary>
/// Canceling a Job (Story 3.5, Design Note 3.5-T1a). The handler and the Job status methods are stubs, so these tests fail
/// until 3.5-T1b.
/// </summary>
public sealed class CancelJobCommandHandlerTests
{
    // 05:00 UTC on Nov 25 is still Nov 24 in Chicago and already Nov 25 in New York.
    private static readonly DateTimeOffset UtcNow = new(2026, 11, 25, 5, 0, 0, TimeSpan.Zero);
    private static readonly VisitInput Nov26Visit = new(new DateOnly(2026, 11, 26), new TimeOnly(9, 0), new TimeOnly(11, 30), "Replace the valve");
    private static readonly VisitInput Nov27Visit = new(new DateOnly(2026, 11, 27), new TimeOnly(14, 30), new TimeOnly(16, 0), "Fit the new tap");

    private readonly IJobRepository _repository = Substitute.For<IJobRepository>();
    private readonly ICustomerRepository _customerRepository = Substitute.For<ICustomerRepository>();
    private readonly IProviderRepository _providerRepository = Substitute.For<IProviderRepository>();
    private readonly ICurrentProvider _currentProvider = Substitute.For<ICurrentProvider>();
    private readonly CancelJobCommandHandler _handler;
    private Provider _provider = Provider.Create(Guid.NewGuid(), UtcNow, "America/Chicago");
    private Customer _customer = null!;
    private Job _job = null!;

    public CancelJobCommandHandlerTests()
    {
        _currentProvider.ProviderId.Returns(_ => _provider.Id);
        _providerRepository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>())
            .Returns(call => call.Arg<Guid>() == _provider.Id ? _provider : null);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(true);
        _handler = new CancelJobCommandHandler(_repository, _customerRepository, _providerRepository, _currentProvider, new FixedTimeProvider(UtcNow));
    }

    [Fact]
    public async Task Cancels_the_found_Job_saves_once_and_answers_the_Job_read_back()
    {
        Given(Nov26Visit, Nov27Visit);
        var readBack = ReadBack();

        var result = await _handler.HandleAsync(new CancelJobCommand(_job.Id, Version: 0), CancellationToken.None);

        Assert.Equal(JobChangeStatus.Changed, result.Status);
        Assert.Same(readBack, result.Job);
        Assert.Equal(JobStatus.Canceled, _job.Status);
        Assert.Equal(new DateOnly(2026, 11, 24), _job.CanceledOn);
        Assert.Equal(1, _job.Version);
        Assert.Equal(2, _job.Visits.Count);
        await _repository.Received(1).FindAsync(_job.Id, Arg.Any<CancellationToken>());
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
        await _repository.Received(1).GetAsync(_job.Id, Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task A_Job_deleted_on_another_device_right_after_the_save_is_not_found()
    {
        // The cancel was saved, but the read back finds nothing: another device deleted the Job in between (Story 3.6).
        Given(Nov26Visit);
        _repository.GetAsync(_job.Id, Arg.Any<CancellationToken>()).Returns((JobDetails?)null);

        var result = await _handler.HandleAsync(new CancelJobCommand(_job.Id, Version: 0), CancellationToken.None);

        Assert.Equal(JobChangeStatus.NotFound, result.Status);
        Assert.Null(result.Job);
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task A_missing_or_another_Providers_Job_is_not_found_and_saves_nothing()
    {
        Given(Nov26Visit);

        var result = await _handler.HandleAsync(new CancelJobCommand(Guid.NewGuid(), Version: 0), CancellationToken.None);

        Assert.Equal(JobChangeStatus.NotFound, result.Status);
        Assert.Null(result.Job);
        Assert.Equal(JobStatus.Active, _job.Status);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
        await _repository.DidNotReceiveWithAnyArgs().GetAsync(default, default);
    }

    [Fact]
    public async Task An_older_version_is_changed_elsewhere_and_changes_nothing()
    {
        Given(Nov26Visit);
        _job.AddVisit(Nov27Visit, UtcNow, new DateTime(2026, 11, 24, 23, 0, 0)); // version 1

        var result = await _handler.HandleAsync(new CancelJobCommand(_job.Id, Version: 0), CancellationToken.None);

        Assert.Equal(JobChangeStatus.ChangedElsewhere, result.Status);
        Assert.Equal(JobStatus.Active, _job.Status);
        Assert.Null(_job.CanceledOn);
        Assert.Equal(1, _job.Version);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task An_older_version_is_checked_before_the_Job_rule()
    {
        // A Job canceled on another device has version 1; this screen still holds version 0 and is told to reload.
        Given(Nov26Visit);
        _job.Cancel(new DateOnly(2026, 11, 24), TestDocumentDetails.Any);

        var result = await _handler.HandleAsync(new CancelJobCommand(_job.Id, Version: 0), CancellationToken.None);

        Assert.Equal(JobChangeStatus.ChangedElsewhere, result.Status);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task A_Completed_Job_is_completed_locked_on_id_and_saves_nothing()
    {
        Given(Nov26Visit);
        _job.Complete(new DateOnly(2026, 11, 24));

        var result = await _handler.HandleAsync(new CancelJobCommand(_job.Id, _job.Version), CancellationToken.None);

        Assert.Equal(JobChangeStatus.Invalid, result.Status);
        Assert.Equal([new JobError(JobErrorCodes.CompletedLocked, "id")], result.Errors);
        Assert.Equal(JobStatus.Completed, _job.Status);
        Assert.Null(_job.CanceledOn);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
        await _repository.DidNotReceiveWithAnyArgs().GetAsync(default, default);
    }

    [Fact]
    public async Task A_Canceled_Job_is_already_canceled_on_id_and_saves_nothing()
    {
        Given(Nov26Visit);
        _job.Cancel(new DateOnly(2026, 11, 20), TestDocumentDetails.Any);

        var result = await _handler.HandleAsync(new CancelJobCommand(_job.Id, _job.Version), CancellationToken.None);

        Assert.Equal(JobChangeStatus.Invalid, result.Status);
        Assert.Equal([new JobError(JobErrorCodes.AlreadyCanceled, "id")], result.Errors);
        Assert.Equal(new DateOnly(2026, 11, 20), _job.CanceledOn);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
        await _repository.DidNotReceiveWithAnyArgs().GetAsync(default, default);
    }

    [Fact]
    public async Task A_save_that_loses_the_race_in_the_database_is_changed_elsewhere()
    {
        Given(Nov26Visit);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(false);

        var result = await _handler.HandleAsync(new CancelJobCommand(_job.Id, Version: 0), CancellationToken.None);

        Assert.Equal(JobChangeStatus.ChangedElsewhere, result.Status);
        Assert.Null(result.Job);
        await _repository.DidNotReceiveWithAnyArgs().GetAsync(default, default);
    }

    [Theory]
    [InlineData("America/Chicago", 24)]
    [InlineData("America/New_York", 25)]
    public async Task CanceledOn_is_today_in_the_Providers_saved_time_zone(string timeZoneId, int expectedDay)
    {
        // 05:00 UTC on Nov 25 is Nov 24 in Chicago and Nov 25 in New York.
        _provider = Provider.Create(Guid.NewGuid(), UtcNow, timeZoneId);
        Given(Nov26Visit);
        ReadBack();

        var result = await _handler.HandleAsync(new CancelJobCommand(_job.Id, Version: 0), CancellationToken.None);

        Assert.Equal(JobChangeStatus.Changed, result.Status);
        Assert.Equal(new DateOnly(2026, 11, expectedDay), _job.CanceledOn);
    }

    // BUG-054: the open documents keep the details as they are at the cancel.
    [Fact]
    public async Task The_open_Estimate_keeps_the_current_details_of_the_Job_and_the_Customer()
    {
        Given(Nov26Visit);
        ReadBack();
        var estimate = Estimate.Create(_provider, _job, _customer, UtcNow, [new EstimateLineItemInput("Valve", 45m, CatalogItemType.Material, TaxStatus.NotTaxable, 2)]);
        _job.Update("Fix bathroom sink", "9 New Rd");
        _customer.Update("Renamed Customer", "customer@example.com", ["5559998888", "5552345678"], [], null, null, null);

        await _handler.HandleAsync(new CancelJobCommand(_job.Id, _job.Version), CancellationToken.None);

        Assert.Equal(EstimateStatus.Canceled, estimate.Status);
        Assert.Equal(
            ("Fix bathroom sink", "9 New Rd", "Renamed Customer", "5559998888"),
            (estimate.JobTitle, estimate.Address, estimate.CustomerName, estimate.CustomerPhone));
    }

    [Fact]
    public async Task A_Customer_gone_meanwhile_is_changed_elsewhere_and_saves_nothing()
    {
        Given(Nov26Visit);
        _customerRepository.FindAsync(_customer.Id, Arg.Any<CancellationToken>()).Returns((Customer?)null);

        var result = await _handler.HandleAsync(new CancelJobCommand(_job.Id, Version: 0), CancellationToken.None);

        Assert.Equal(JobChangeStatus.ChangedElsewhere, result.Status);
        Assert.Equal(JobStatus.Active, _job.Status);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    // What the repository reads back after the save; the Customer name shows that the answer comes from the read.
    private JobDetails ReadBack()
    {
        var readBack = new JobDetails(
            _job.Id,
            JobStatus.Canceled,
            _job.CreatedOn,
            new DateOnly(2026, 11, 24),
            null,
            new JobCustomer(_job.CustomerId, "Read back", "read@example.com", null),
            _job.Address,
            _job.Description,
            [],
            1,
            CanBeDeleted: false,
            HasDraftDocuments: false,
            HasExpenses: false,
            Estimate: null);
        _repository.GetAsync(_job.Id, Arg.Any<CancellationToken>()).Returns(readBack);
        return readBack;
    }

    /// <summary>Builds the Provider's Job with these Visits and lets the repository find it.</summary>
    private void Given(params VisitInput[] visits)
    {
        // Created a day before the handler's clock: a Job can't be created with a Visit before its own day (a Job.Create rule).
        _customer = Customer.Create(_provider.Id, UtcNow.AddDays(-1), "Test Customer", "customer@example.com", ["5552345678", "5559998888"], [], null, null, null);
        _customerRepository.FindAsync(_customer.Id, Arg.Any<CancellationToken>()).Returns(_customer);
        _job = Job.Create(_provider.Id, _customer.Id, UtcNow.AddDays(-1), _provider.TimeZoneId, "12 Main St", "Fix kitchen sink", visits);
        _repository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>())
            .Returns(call => call.Arg<Guid>() == _job.Id ? _job : null);
    }
}