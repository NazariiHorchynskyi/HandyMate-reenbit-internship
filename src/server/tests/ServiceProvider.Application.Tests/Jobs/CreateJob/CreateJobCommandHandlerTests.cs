using NSubstitute;

using ServiceProvider.Application.Jobs;
using ServiceProvider.Application.Jobs.CreateJob;
using ServiceProvider.Application.Providers;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Application.Tests.Jobs.CreateJob;

/// <summary>Creating a Job (Story 3.1, Design Note 3.1-T1a/T1b). The Visit order is the repository's (decision F1), checked by the API tests.</summary>
public sealed class CreateJobCommandHandlerTests
{
    // 05:00 UTC on Nov 25 is still Nov 24 in Chicago and already Nov 25 in New York.
    private static readonly DateTimeOffset UtcNow = new(2026, 11, 25, 5, 0, 0, TimeSpan.Zero);
    private static readonly Guid CustomerId = Guid.NewGuid();

    private readonly IJobRepository _repository = Substitute.For<IJobRepository>();
    private readonly IProviderRepository _providerRepository = Substitute.For<IProviderRepository>();
    private readonly ICurrentProvider _currentProvider = Substitute.For<ICurrentProvider>();
    private readonly CreateJobCommandHandler _handler;
    private readonly List<string> _calls = [];
    private Provider _provider = Provider.Create(Guid.NewGuid(), UtcNow, "America/Chicago");
    private Job? _added;

    public CreateJobCommandHandlerTests()
    {
        _currentProvider.ProviderId.Returns(_ => _provider.Id);
        _providerRepository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>())
            .Returns(call => call.Arg<Guid>() == _provider.Id ? _provider : null);
        _repository.CustomerExistsAsync(CustomerId, Arg.Any<CancellationToken>()).Returns(true);
        _repository.When(repository => repository.Add(Arg.Any<Job>())).Do(call =>
        {
            _added = call.Arg<Job>();
            _calls.Add(nameof(IJobRepository.Add));
        });
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(_ =>
        {
            _calls.Add(nameof(IJobRepository.SaveChangesAsync));
            return true;
        });
        _repository.GetAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns(call =>
        {
            _calls.Add(nameof(IJobRepository.GetAsync));
            return _added is not null && call.Arg<Guid>() == _added.Id ? Details(_added) : null;
        });
        _handler = new CreateJobCommandHandler(_repository, _providerRepository, _currentProvider, new FixedTimeProvider(UtcNow));
    }

    [Fact]
    public async Task Adds_one_Job_with_every_Visit_for_the_signed_in_Provider_saves_once_and_returns_what_the_read_returns()
    {
        var result = await _handler.HandleAsync(
            new CreateJobCommand(new JobInput(
                CustomerId,
                " 12  Main St, Apt #4 ",
                "  Fix kitchen sink ",
                [
                    new VisitCardInput(new DateOnly(2026, 11, 27), new TimeOnly(14, 30), new TimeOnly(16, 0), "Replace the valve"),
                    new VisitCardInput(new DateOnly(2026, 11, 26), new TimeOnly(9, 0), new TimeOnly(11, 30), " Inspect the leak "),
                ])),
            CancellationToken.None);

        Assert.Equal(CreateJobStatus.Created, result.Status);
        Assert.NotNull(_added);
        Assert.Equal(_provider.Id, _added.ProviderId);
        Assert.Equal(CustomerId, _added.CustomerId);
        Assert.Equal("12 Main St, Apt #4", _added.Address);
        Assert.Equal("Fix kitchen sink", _added.Description);
        Assert.Equal(JobStatus.Active, _added.Status);
        Assert.Equal(0, _added.Version);
        Assert.Equal(
            [
                (new DateOnly(2026, 11, 26), new TimeOnly(9, 0), new TimeOnly(11, 30), "Inspect the leak", _added.Id),
                (new DateOnly(2026, 11, 27), new TimeOnly(14, 30), new TimeOnly(16, 0), "Replace the valve", _added.Id),
            ],
            _added.Visits
                .Select(visit => (visit.Date, visit.StartTime, visit.EndTime, visit.Purpose, visit.JobId))
                .OrderBy(visit => visit.Date));
        _repository.Received(1).Add(Arg.Any<Job>());
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());

        // The answer is the saved Job read back, not built from the entity (decision F1).
        Assert.Equal([nameof(IJobRepository.Add), nameof(IJobRepository.SaveChangesAsync), nameof(IJobRepository.GetAsync)], _calls);
        Assert.Equal(_added.Id, result.Job!.Id);
        Assert.Equal("Read back", result.Job.Customer.Name);
    }

    [Theory]
    [InlineData("America/Chicago", 24)]
    [InlineData("America/New_York", 25)]
    public async Task CreatedOn_is_today_in_the_Providers_saved_time_zone(string timeZoneId, int expectedDay)
    {
        _provider = Provider.Create(Guid.NewGuid(), UtcNow, timeZoneId);

        var result = await _handler.HandleAsync(new CreateJobCommand(ValidInput()), CancellationToken.None);

        Assert.Equal(CreateJobStatus.Created, result.Status);
        Assert.Equal(new DateOnly(2026, 11, expectedDay), _added!.CreatedOn);
    }

    // The Provider is read first for today in its time zone (decision E2); the Customer is not checked.
    [Fact]
    public async Task Invalid_input_returns_every_error_checks_no_Customer_and_adds_nothing()
    {
        var result = await _handler.HandleAsync(
            new CreateJobCommand(new JobInput(null, null, " ", [new VisitCardInput(new DateOnly(2026, 11, 26), new TimeOnly(9, 0), null, "Inspect")])),
            CancellationToken.None);

        Assert.Equal(CreateJobStatus.Invalid, result.Status);
        Assert.Null(result.Job);
        Assert.Equal(
            [
                new JobError(JobErrorCodes.CustomerRequired, "customerId"),
                new JobError(JobErrorCodes.DescriptionRequired, "description"),
                new JobError(JobErrorCodes.VisitEndTimeRequired, "visits[0].endTime"),
            ],
            result.Errors);
        await _providerRepository.Received(1).FindAsync(_provider.Id, Arg.Any<CancellationToken>());
        await _repository.DidNotReceiveWithAnyArgs().CustomerExistsAsync(default, default);
        _repository.DidNotReceiveWithAnyArgs().Add(default!);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    // At 05:00 UTC on Nov 25 it is still Nov 24 in Chicago and already Nov 25 in New York (decision E2).
    [Theory]
    [InlineData("America/Chicago", true)]
    [InlineData("America/New_York", false)]
    public async Task A_Visit_on_Nov_24_is_today_in_Chicago_and_in_the_past_in_New_York(string timeZoneId, bool valid)
    {
        _provider = Provider.Create(Guid.NewGuid(), UtcNow, timeZoneId);
        var input = ValidInput() with
        {
            Visits = [new VisitCardInput(new DateOnly(2026, 11, 24), new TimeOnly(9, 0), new TimeOnly(11, 30), "Inspect the leak")],
        };

        var result = await _handler.HandleAsync(new CreateJobCommand(input), CancellationToken.None);

        if (valid)
        {
            Assert.Equal(CreateJobStatus.Created, result.Status);
            Assert.Equal(new DateOnly(2026, 11, 24), Assert.Single(_added!.Visits).Date);
        }
        else
        {
            Assert.Equal(CreateJobStatus.Invalid, result.Status);
            Assert.Equal([new JobError(JobErrorCodes.VisitDateInPast, "visits[0].date")], result.Errors);
            _repository.DidNotReceiveWithAnyArgs().Add(default!);
        }
    }

    // One rule with an added Visit (Design Note 3.3-T1b): a Visit from 11:00 PM yesterday still running is accepted.
    [Fact]
    public async Task A_Visit_from_11_PM_yesterday_to_1_AM_is_accepted_at_12_30_AM()
    {
        // 06:30 UTC on Nov 25 is 12:30 AM in Chicago.
        var handler = new CreateJobCommandHandler(
            _repository, _providerRepository, _currentProvider, new FixedTimeProvider(new DateTimeOffset(2026, 11, 25, 6, 30, 0, TimeSpan.Zero)));
        var input = ValidInput() with
        {
            Visits = [new VisitCardInput(new DateOnly(2026, 11, 24), new TimeOnly(23, 0), new TimeOnly(1, 0), "Inspect the leak")],
        };

        var result = await handler.HandleAsync(new CreateJobCommand(input), CancellationToken.None);

        Assert.Equal(CreateJobStatus.Created, result.Status);
        Assert.Equal(new DateOnly(2026, 11, 25), _added!.CreatedOn);
        Assert.Equal(new DateOnly(2026, 11, 24), Assert.Single(_added.Visits).Date);
    }

    [Fact]
    public async Task A_missing_or_another_Providers_Customer_is_customer_not_found_and_adds_nothing()
    {
        var result = await _handler.HandleAsync(
            new CreateJobCommand(ValidInput() with { CustomerId = Guid.NewGuid() }),
            CancellationToken.None);

        Assert.Equal(CreateJobStatus.Invalid, result.Status);
        Assert.Equal([new JobError(JobErrorCodes.CustomerNotFound, "customerId")], result.Errors);
        _repository.DidNotReceiveWithAnyArgs().Add(default!);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    // Story 2.3 (Design Note 2.3-T6): the Customer is deleted on another device between the check and the save.
    [Fact]
    public async Task A_save_lost_with_the_Customer_deleted_meanwhile_is_customer_not_found()
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(_ =>
        {
            _repository.CustomerExistsAsync(CustomerId, Arg.Any<CancellationToken>()).Returns(false);
            return false;
        });
        CreateJobResult? result = null;

        Assert.Null(await Record.ExceptionAsync(async () =>
            result = await _handler.HandleAsync(new CreateJobCommand(ValidInput()), CancellationToken.None)));

        Assert.Equal(CreateJobStatus.Invalid, result!.Status);
        Assert.Equal([new JobError(JobErrorCodes.CustomerNotFound, "customerId")], result.Errors);
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
        await _repository.DidNotReceiveWithAnyArgs().GetAsync(default, default);
    }

    // A save lost for another reason, with the Customer still there, is a server error, as before.
    [Fact]
    public async Task A_save_lost_with_the_Customer_still_there_throws()
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(false);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _handler.HandleAsync(new CreateJobCommand(ValidInput()), CancellationToken.None));
    }

    private static JobInput ValidInput() => new(
        CustomerId,
        null,
        "Fix kitchen sink",
        [new VisitCardInput(new DateOnly(2026, 11, 26), new TimeOnly(9, 0), new TimeOnly(11, 30), "Inspect the leak")]);

    // What the repository reads back; the Customer name shows that the answer comes from the read.
    private static JobDetails Details(Job job) => new(
        job.Id,
        job.Status,
        job.CreatedOn,
        job.CanceledOn,
        job.PaidOn,
        new JobCustomer(job.CustomerId, "Read back", "read@example.com", null),
        job.Address,
        job.Description,
        [.. job.Visits.Select(visit => new VisitDetails(visit.Id, visit.Date, visit.StartTime, visit.EndTime, visit.Purpose, visit.Version))],
        job.Version,
        CanBeDeleted: true,
        HasDraftDocuments: false,
        HasExpenses: false,
        Estimate: null);
}