using NSubstitute;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Estimates.CreateEstimate;
using ServiceProvider.Application.Jobs;
using ServiceProvider.Application.Providers;
using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Application.Tests.Estimates.CreateEstimate;

/// <summary>
/// Making the Estimate of a Job (Story 4.1, Design Note 4.1-T1, section 2). Each repository read gives a fresh Provider,
/// Customer and Job, as a real one does after a failed save forgot what it tracked.
/// </summary>
public sealed class CreateEstimateCommandHandlerTests
{
    // 05:00 UTC on Dec 2 is still Dec 1 in Chicago and already Dec 2 in New York.
    private static readonly DateTimeOffset UtcNow = new(2026, 12, 2, 5, 0, 0, TimeSpan.Zero);
    private static readonly EstimateItemInput Valve = new("Valve", 45m, CatalogItemType.Material, true, 2);

    private readonly IJobRepository _jobRepository = Substitute.For<IJobRepository>();
    private readonly IJobInvoiceReader _invoiceReader = Substitute.For<IJobInvoiceReader>();
    private readonly IEstimateRepository _repository = Substitute.For<IEstimateRepository>();
    private readonly IProviderRepository _providerRepository = Substitute.For<IProviderRepository>();
    private readonly IEstimateReader _reader = Substitute.For<IEstimateReader>();
    private readonly ICurrentProvider _currentProvider = Substitute.For<ICurrentProvider>();
    private readonly CreateEstimateCommandHandler _handler;
    private readonly List<Estimate> _added = [];
    private Provider _provider = null!;
    private Customer _customer = null!;
    private Job _job = null!;
    private JobStatus _jobStatus = JobStatus.Active;
    private decimal _taxRate = 8.875m;
    private bool _jobHasEstimate;
    private bool _jobHasInvoice;
    private bool _jobReadHasInvoice;

    public CreateEstimateCommandHandlerTests()
    {
        var providerId = Guid.NewGuid();
        _currentProvider.ProviderId.Returns(providerId);
        _providerRepository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns(_ =>
        {
            _provider = Provider.Create(Guid.NewGuid(), UtcNow, "America/Chicago");
            if (_taxRate > 0m)
            {
                _provider.UpdateTaxAndTimeZone(TaxSettings.Create("Sales tax", _taxRate), "America/Chicago");
            }

            return _provider;
        });
        _jobRepository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns(_ => NewJob());
        _invoiceReader.HasInvoiceAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns(_ => _jobHasInvoice);
        _repository.FindCustomerAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns(_ => _customer);
        _repository.When(repository => repository.Add(Arg.Any<Estimate>())).Do(call => _added.Add(call.Arg<Estimate>()));
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(EstimateSaveResult.Saved);
        _reader.GetAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns(call => Details(call.Arg<Guid>()));
        _handler = new CreateEstimateCommandHandler(
            _jobRepository, _invoiceReader, _repository, _providerRepository, _reader, _currentProvider, new FixedTimeProvider(UtcNow));
    }

    [Fact]
    public async Task Adds_one_Draft_Estimate_with_the_next_number_saves_once_and_answers_the_Estimate_read_back()
    {
        var result = await _handler.HandleAsync(new CreateEstimateCommand(Guid.NewGuid(), [Valve]), CancellationToken.None);

        var estimate = Assert.Single(_added);
        Assert.Equal(CreateEstimateStatus.Created, result.Status);
        Assert.Equal(estimate.Id, result.Estimate!.Id);
        Assert.Equal("Read back", result.Estimate.CustomerName);
        Assert.Equal(EstimateStatus.Draft, estimate.Status);
        Assert.Equal("E-0001", estimate.Number);
        Assert.Equal(1, _provider.LastEstimateNumber);
        Assert.Equal(_job.Id, estimate.JobId);
        Assert.Equal(_provider.Id, estimate.ProviderId);
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
        await _reader.Received(1).GetAsync(estimate.Id, Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task The_Estimate_copies_the_Customer_and_the_Job_address_and_is_dated_in_the_Providers_time_zone()
    {
        await _handler.HandleAsync(new CreateEstimateCommand(Guid.NewGuid(), [Valve]), CancellationToken.None);

        var estimate = Assert.Single(_added);
        Assert.Equal("Linda Carter", estimate.CustomerName);
        Assert.Equal("5552345678", estimate.CustomerPhone);
        Assert.Equal("12 Main St", estimate.Address);
        Assert.Equal(new DateOnly(2026, 12, 1), estimate.CreatedOn);
    }

    [Fact]
    public async Task A_typed_Line_item_is_copied_with_its_tax_flag_and_quantity()
    {
        await _handler.HandleAsync(
            new CreateEstimateCommand(Guid.NewGuid(), [Valve, new EstimateItemInput(" Labor ", 80.5m, CatalogItemType.Service, false, 1)]),
            CancellationToken.None);

        var items = Assert.Single(_added).Items;
        Assert.Equal(["Valve", "Labor"], items.Select(item => item.Name));
        Assert.Equal([TaxStatus.Taxable, TaxStatus.NotTaxable], items.Select(item => item.TaxStatus));
        Assert.Equal([2, 1], items.Select(item => item.Quantity));
    }

    [Fact]
    public async Task The_Estimate_stores_the_Providers_tax_and_the_worked_out_money()
    {
        await _handler.HandleAsync(
            new CreateEstimateCommand(Guid.NewGuid(), [Valve, new EstimateItemInput("Labor", 80.5m, CatalogItemType.Service, false, 1)]),
            CancellationToken.None);

        var estimate = Assert.Single(_added);
        Assert.Equal(("Sales tax", 8.875m), (estimate.TaxName, estimate.TaxRate));
        Assert.Equal((170.5m, 7.99m, 178.49m), (estimate.Subtotal, estimate.Tax, estimate.Total));
    }

    [Fact]
    public async Task A_Taxable_item_with_no_tax_rate_is_tax_rate_required_on_items_and_uses_no_number()
    {
        _taxRate = 0m;

        var result = await _handler.HandleAsync(new CreateEstimateCommand(Guid.NewGuid(), [Valve]), CancellationToken.None);

        Assert.Equal(CreateEstimateStatus.Invalid, result.Status);
        Assert.Equal([new EstimateError(EstimateErrorCodes.TaxRateRequired, "items")], result.Errors);
        Assert.Empty(_added);
        Assert.Equal(0, _provider.LastEstimateNumber);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task No_Taxable_item_and_no_tax_rate_saves_with_no_tax()
    {
        _taxRate = 0m;

        var result = await _handler.HandleAsync(
            new CreateEstimateCommand(Guid.NewGuid(), [Valve with { Taxable = false }]), CancellationToken.None);

        Assert.Equal(CreateEstimateStatus.Created, result.Status);
        var estimate = Assert.Single(_added);
        Assert.Equal((null, null, null), (estimate.TaxName, estimate.TaxRate, estimate.Tax));
        Assert.Equal((90m, 90m), (estimate.Subtotal, estimate.Total));
        Assert.Equal(1, _provider.LastEstimateNumber);
    }

    [Fact]
    public async Task Bad_item_fields_are_reported_without_the_tax_check_even_with_no_tax_rate()
    {
        _taxRate = 0m;

        var result = await _handler.HandleAsync(
            new CreateEstimateCommand(Guid.NewGuid(), [Valve, Valve with { Quantity = 0 }]), CancellationToken.None);

        Assert.Equal([new EstimateError(EstimateItemErrorCodes.QuantityOutOfRange, "items[1].quantity")], result.Errors);
        Assert.Empty(_added);
    }

    [Fact]
    public async Task The_lock_the_existing_Estimate_and_the_items_are_checked_before_the_tax_rate()
    {
        _taxRate = 0m;
        _jobStatus = JobStatus.Canceled;

        var locked = await _handler.HandleAsync(new CreateEstimateCommand(Guid.NewGuid(), [Valve]), CancellationToken.None);

        Assert.Equal([new EstimateError(JobErrorCodes.JobLocked, "jobId")], locked.Errors);
        _jobStatus = JobStatus.Completed;

        var completed = await _handler.HandleAsync(new CreateEstimateCommand(Guid.NewGuid(), [Valve]), CancellationToken.None);

        Assert.Equal([new EstimateError(JobErrorCodes.CompletedLocked, "jobId")], completed.Errors);
        _jobStatus = JobStatus.Active;
        _jobHasEstimate = true;

        var exists = await _handler.HandleAsync(new CreateEstimateCommand(Guid.NewGuid(), [Valve]), CancellationToken.None);

        Assert.Equal(CreateEstimateStatus.AlreadyExists, exists.Status);
        _jobHasEstimate = false;

        var none = await _handler.HandleAsync(new CreateEstimateCommand(Guid.NewGuid(), []), CancellationToken.None);
        var tooMany = await _handler.HandleAsync(new CreateEstimateCommand(Guid.NewGuid(), [.. Enumerable.Repeat(Valve, 21)]), CancellationToken.None);

        Assert.Equal([new EstimateError(EstimateErrorCodes.ItemsRequired, "items")], none.Errors);
        Assert.Equal([new EstimateError(EstimateErrorCodes.TooManyItems, "items")], tooMany.Errors);
        Assert.Empty(_added);
    }

    [Fact]
    public async Task A_missing_or_another_Providers_Job_is_not_found_and_saves_nothing()
    {
        _jobRepository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns((Job?)null);

        var result = await _handler.HandleAsync(new CreateEstimateCommand(Guid.NewGuid(), [Valve]), CancellationToken.None);

        Assert.Equal(CreateEstimateStatus.NotFound, result.Status);
        Assert.Empty(_added);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task A_Canceled_Job_is_job_locked_on_jobId_and_uses_no_number()
    {
        _jobStatus = JobStatus.Canceled;

        var result = await _handler.HandleAsync(new CreateEstimateCommand(Guid.NewGuid(), [Valve]), CancellationToken.None);

        Assert.Equal(CreateEstimateStatus.Invalid, result.Status);
        Assert.Equal([new EstimateError(JobErrorCodes.JobLocked, "jobId")], result.Errors);
        Assert.Empty(_added);
        Assert.Equal(0, _provider.LastEstimateNumber);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task A_Completed_Job_is_job_completed_locked_on_jobId()
    {
        _jobStatus = JobStatus.Completed;

        var result = await _handler.HandleAsync(new CreateEstimateCommand(Guid.NewGuid(), [Valve]), CancellationToken.None);

        Assert.Equal(CreateEstimateStatus.Invalid, result.Status);
        Assert.Equal([new EstimateError(JobErrorCodes.CompletedLocked, "jobId")], result.Errors);
        Assert.Empty(_added);
    }

    [Fact]
    public async Task The_lock_is_checked_before_the_items()
    {
        _jobStatus = JobStatus.Canceled;

        var result = await _handler.HandleAsync(new CreateEstimateCommand(Guid.NewGuid(), []), CancellationToken.None);

        Assert.Equal([new EstimateError(JobErrorCodes.JobLocked, "jobId")], result.Errors);
    }

    [Fact]
    public async Task A_Job_that_has_an_Estimate_is_already_exists_and_saves_nothing_even_with_no_items()
    {
        _jobHasEstimate = true;

        var result = await _handler.HandleAsync(new CreateEstimateCommand(Guid.NewGuid(), []), CancellationToken.None);

        Assert.Equal(CreateEstimateStatus.AlreadyExists, result.Status);
        Assert.Empty(_added);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    // Design Note 4.5-T1: a Job with an Invoice takes no new Estimate.
    [Fact]
    public async Task A_Job_with_an_Invoice_is_job_invoiced_on_jobId_saves_nothing_and_uses_no_number()
    {
        _jobHasInvoice = true;

        var result = await _handler.HandleAsync(new CreateEstimateCommand(Guid.NewGuid(), [Valve]), CancellationToken.None);

        Assert.Equal(CreateEstimateStatus.Invalid, result.Status);
        Assert.Equal([new EstimateError(JobErrorCodes.Invoiced, "jobId")], result.Errors);
        Assert.Empty(_added);
        Assert.Equal(0, _provider.LastEstimateNumber);
        _repository.DidNotReceiveWithAnyArgs().Add(default!);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task The_Invoice_is_asked_once_for_the_Job_that_was_read()
    {
        await _handler.HandleAsync(new CreateEstimateCommand(Guid.NewGuid(), [Valve]), CancellationToken.None);

        await _invoiceReader.Received(1).HasInvoiceAsync(_job.Id, Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task With_no_Invoice_the_Estimate_is_made_as_before()
    {
        _jobHasInvoice = false;

        var result = await _handler.HandleAsync(new CreateEstimateCommand(Guid.NewGuid(), [Valve]), CancellationToken.None);

        Assert.Equal(CreateEstimateStatus.Created, result.Status);
        Assert.Single(_added);
        Assert.Equal(1, _provider.LastEstimateNumber);
    }

    [Fact]
    public async Task A_missing_or_another_Providers_Job_is_not_found_and_the_Invoice_is_not_asked()
    {
        _jobHasInvoice = true;
        _jobRepository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns((Job?)null);

        var result = await _handler.HandleAsync(new CreateEstimateCommand(Guid.NewGuid(), [Valve]), CancellationToken.None);

        Assert.Equal(CreateEstimateStatus.NotFound, result.Status);
        await _invoiceReader.DidNotReceiveWithAnyArgs().HasInvoiceAsync(default, default);
    }

    [Theory]
    [InlineData(JobStatus.Canceled, JobErrorCodes.JobLocked)]
    [InlineData(JobStatus.Completed, JobErrorCodes.CompletedLocked)]
    public async Task The_lock_is_answered_before_the_Invoice_and_the_Invoice_is_not_asked(JobStatus status, string code)
    {
        _jobHasInvoice = true;
        _jobStatus = status;

        var result = await _handler.HandleAsync(new CreateEstimateCommand(Guid.NewGuid(), [Valve]), CancellationToken.None);

        Assert.Equal([new EstimateError(code, "jobId")], result.Errors);
        await _invoiceReader.DidNotReceiveWithAnyArgs().HasInvoiceAsync(default, default);
    }

    [Fact]
    public async Task The_existing_Estimate_is_answered_before_the_Invoice()
    {
        _jobHasInvoice = true;
        _jobHasEstimate = true;

        var result = await _handler.HandleAsync(new CreateEstimateCommand(Guid.NewGuid(), [Valve]), CancellationToken.None);

        Assert.Equal(CreateEstimateStatus.AlreadyExists, result.Status);
        Assert.Empty(_added);
    }

    [Fact]
    public async Task The_Invoice_is_answered_before_the_items_the_item_count_the_item_fields_and_the_tax_rate()
    {
        _jobHasInvoice = true;
        _taxRate = 0m;

        IReadOnlyList<EstimateItemInput?>[] bodies =
        [
            [],
            [.. Enumerable.Repeat(Valve, 21)],
            [Valve with { Quantity = 0 }],
            [Valve],
        ];

        foreach (var items in bodies)
        {
            var result = await _handler.HandleAsync(new CreateEstimateCommand(Guid.NewGuid(), items), CancellationToken.None);

            Assert.Equal([new EstimateError(JobErrorCodes.Invoiced, "jobId")], result.Errors);
        }

        Assert.Empty(_added);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task The_Invoice_is_answered_before_the_tax_rate_required_by_a_Taxable_item()
    {
        _taxRate = 0m;
        var command = new CreateEstimateCommand(Guid.NewGuid(), [Valve with { Taxable = true }]);

        var withoutInvoice = await _handler.HandleAsync(command, CancellationToken.None);
        _jobHasInvoice = true;
        var withInvoice = await _handler.HandleAsync(command, CancellationToken.None);

        Assert.Equal([new EstimateError(EstimateErrorCodes.TaxRateRequired, "items")], withoutInvoice.Errors);
        Assert.Equal([new EstimateError(JobErrorCodes.Invoiced, "jobId")], withInvoice.Errors);
        Assert.Empty(_added);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Theory]
    [MemberData(nameof(NoItems))]
    public async Task No_Line_item_is_items_required_on_items_and_uses_no_number(IReadOnlyList<EstimateItemInput?>? items)
    {
        var result = await _handler.HandleAsync(new CreateEstimateCommand(Guid.NewGuid(), items), CancellationToken.None);

        Assert.Equal(CreateEstimateStatus.Invalid, result.Status);
        Assert.Equal([new EstimateError(EstimateErrorCodes.ItemsRequired, "items")], result.Errors);
        Assert.Empty(_added);
        Assert.Equal(0, _provider.LastEstimateNumber);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    public static TheoryData<IReadOnlyList<EstimateItemInput?>?> NoItems => new() { null, Array.Empty<EstimateItemInput?>() };

    [Fact]
    public async Task Every_bad_item_field_is_reported_at_once_and_nothing_is_saved()
    {
        var result = await _handler.HandleAsync(
            new CreateEstimateCommand(Guid.NewGuid(), [Valve, new EstimateItemInput(" ", -1m, null, null, 0)]),
            CancellationToken.None);

        Assert.Equal(CreateEstimateStatus.Invalid, result.Status);
        Assert.Equal(
            [
                ("items[1].name", EstimateItemErrorCodes.NameRequired),
                ("items[1].unitPrice", EstimateItemErrorCodes.PriceOutOfRange),
                ("items[1].type", EstimateItemErrorCodes.TypeRequired),
                ("items[1].taxable", EstimateItemErrorCodes.TaxableRequired),
                ("items[1].quantity", EstimateItemErrorCodes.QuantityOutOfRange),
            ],
            result.Errors.Select(error => (error.Field, error.Code)));
        Assert.Empty(_added);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task Twenty_Line_items_are_saved()
    {
        var result = await _handler.HandleAsync(new CreateEstimateCommand(Guid.NewGuid(), [.. Enumerable.Repeat(Valve, 20)]), CancellationToken.None);

        Assert.Equal(CreateEstimateStatus.Created, result.Status);
        Assert.Equal(20, Assert.Single(_added).Items.Count);
    }

    [Fact]
    public async Task More_than_20_Line_items_is_only_too_many_items_on_items_and_uses_no_number()
    {
        var result = await _handler.HandleAsync(
            new CreateEstimateCommand(Guid.NewGuid(), [new EstimateItemInput(" ", -1m, null, null, 0), .. Enumerable.Repeat(Valve, 20)]),
            CancellationToken.None);

        Assert.Equal(CreateEstimateStatus.Invalid, result.Status);
        Assert.Equal([new EstimateError(EstimateErrorCodes.TooManyItems, "items")], result.Errors);
        Assert.Empty(_added);
        Assert.Equal(0, _provider.LastEstimateNumber);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task The_lock_and_the_existing_Estimate_are_checked_before_the_item_count()
    {
        var tooMany = Enumerable.Repeat(Valve, 21).ToArray();
        _jobStatus = JobStatus.Canceled;

        var locked = await _handler.HandleAsync(new CreateEstimateCommand(Guid.NewGuid(), tooMany), CancellationToken.None);

        Assert.Equal([new EstimateError(JobErrorCodes.JobLocked, "jobId")], locked.Errors);
        _jobStatus = JobStatus.Active;
        _jobHasEstimate = true;

        var exists = await _handler.HandleAsync(new CreateEstimateCommand(Guid.NewGuid(), tooMany), CancellationToken.None);

        Assert.Equal(CreateEstimateStatus.AlreadyExists, exists.Status);
        Assert.Empty(_added);
    }

    [Fact]
    public async Task A_quantity_above_999_is_out_of_range_and_uses_no_number()
    {
        var result = await _handler.HandleAsync(
            new CreateEstimateCommand(Guid.NewGuid(), [Valve with { Quantity = 999 }, Valve with { Quantity = 1000 }]),
            CancellationToken.None);

        Assert.Equal(CreateEstimateStatus.Invalid, result.Status);
        Assert.Equal([new EstimateError(EstimateItemErrorCodes.QuantityOutOfRange, "items[1].quantity")], result.Errors);
        Assert.Empty(_added);
        Assert.Equal(0, _provider.LastEstimateNumber);
    }

    [Fact]
    public async Task A_save_refused_because_the_Job_has_an_Estimate_now_is_already_exists()
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(EstimateSaveResult.AlreadyExists);

        var result = await _handler.HandleAsync(new CreateEstimateCommand(Guid.NewGuid(), [Valve]), CancellationToken.None);

        Assert.Equal(CreateEstimateStatus.AlreadyExists, result.Status);
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
        await _reader.DidNotReceiveWithAnyArgs().GetAsync(default, default);
    }

    [Fact]
    public async Task A_double_tap_finds_the_Estimate_of_the_first_tap_after_a_lost_save_and_is_already_exists()
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(_ =>
        {
            // The other tap saved its Estimate while this one lost: the Job read again has it.
            _jobHasEstimate = true;
            return EstimateSaveResult.ChangedElsewhere;
        });

        var result = await _handler.HandleAsync(new CreateEstimateCommand(Guid.NewGuid(), [Valve]), CancellationToken.None);

        Assert.Equal(CreateEstimateStatus.AlreadyExists, result.Status);
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
        await _reader.DidNotReceiveWithAnyArgs().GetAsync(default, default);
    }

    // Story 5.2: an Invoice made at the same moment takes a number from the same Provider row, so this save loses; the Job read
    // again has the Invoice, so the answer is the one a Job with an Invoice gets (job.invoiced), not a plain conflict.
    [Fact]
    public async Task A_save_lost_to_an_Invoice_made_meanwhile_is_job_invoiced_on_jobId_without_a_repeat()
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(_ =>
        {
            _jobReadHasInvoice = true;
            return EstimateSaveResult.ChangedElsewhere;
        });

        var result = await _handler.HandleAsync(new CreateEstimateCommand(Guid.NewGuid(), [Valve]), CancellationToken.None);

        Assert.Equal(CreateEstimateStatus.Invalid, result.Status);
        Assert.Equal([new EstimateError(JobErrorCodes.Invoiced, "jobId")], result.Errors);
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
        await _reader.DidNotReceiveWithAnyArgs().GetAsync(default, default);
    }

    [Fact]
    public async Task A_save_lost_with_both_an_Invoice_and_an_Estimate_on_the_Job_is_job_invoiced()
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(_ =>
        {
            _jobReadHasInvoice = true;
            _jobHasEstimate = true;
            return EstimateSaveResult.ChangedElsewhere;
        });

        var result = await _handler.HandleAsync(new CreateEstimateCommand(Guid.NewGuid(), [Valve]), CancellationToken.None);

        Assert.Equal([new EstimateError(JobErrorCodes.Invoiced, "jobId")], result.Errors);
    }

    // Decision H (Story 5.2): the save also checks the Job's Version.
    [Fact]
    public async Task The_Jobs_Version_is_guarded_once_for_the_Job_that_was_read_before_the_save_and_not_when_a_check_refuses()
    {
        await _handler.HandleAsync(new CreateEstimateCommand(Guid.NewGuid(), [Valve]), CancellationToken.None);

        _jobRepository.Received(1).GuardVersion(_job);
        _jobRepository.ClearReceivedCalls();
        await _handler.HandleAsync(new CreateEstimateCommand(Guid.NewGuid(), []), CancellationToken.None);
        _jobHasInvoice = true;
        await _handler.HandleAsync(new CreateEstimateCommand(Guid.NewGuid(), [Valve]), CancellationToken.None);

        _jobRepository.DidNotReceiveWithAnyArgs().GuardVersion(default!);
    }

    [Theory]
    [InlineData(JobStatus.Canceled, JobErrorCodes.JobLocked)]
    [InlineData(JobStatus.Completed, JobErrorCodes.CompletedLocked)]
    public async Task A_save_lost_with_the_Job_locked_meanwhile_is_job_locked_or_completed_locked_on_jobId_before_the_Invoice_and_the_Estimate(JobStatus status, string code)
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(_ =>
        {
            _jobStatus = status;
            _jobReadHasInvoice = true;
            _jobHasEstimate = true;
            return EstimateSaveResult.ChangedElsewhere;
        });

        var result = await _handler.HandleAsync(new CreateEstimateCommand(Guid.NewGuid(), [Valve]), CancellationToken.None);

        Assert.Equal(CreateEstimateStatus.Invalid, result.Status);
        Assert.Equal([new EstimateError(code, "jobId")], result.Errors);
        await _reader.DidNotReceiveWithAnyArgs().GetAsync(default, default);
    }

    [Fact]
    public async Task A_save_lost_with_the_Job_deleted_meanwhile_is_not_found()
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(_ =>
        {
            _jobRepository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns((Job?)null);
            return EstimateSaveResult.ChangedElsewhere;
        });

        var result = await _handler.HandleAsync(new CreateEstimateCommand(Guid.NewGuid(), [Valve]), CancellationToken.None);

        Assert.Equal(CreateEstimateStatus.NotFound, result.Status);
    }

    [Fact]
    public async Task A_save_lost_to_another_change_of_the_Provider_is_changed_elsewhere_without_a_repeat()
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(EstimateSaveResult.ChangedElsewhere);

        var result = await _handler.HandleAsync(new CreateEstimateCommand(Guid.NewGuid(), [Valve]), CancellationToken.None);

        Assert.Equal(CreateEstimateStatus.ChangedElsewhere, result.Status);
        Assert.Null(result.Estimate);
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
        await _reader.DidNotReceiveWithAnyArgs().GetAsync(default, default);
    }

    [Fact]
    public async Task Without_a_signed_in_Provider_it_throws()
    {
        _currentProvider.ProviderId.Returns((Guid?)null);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _handler.HandleAsync(new CreateEstimateCommand(Guid.NewGuid(), [Valve]), CancellationToken.None));
    }

    // A fresh Customer and Job of the Provider just read, in the state the test set.
    private Job NewJob()
    {
        _customer = Customer.Create(_provider.Id, UtcNow, "Linda Carter", "linda@example.com", ["(555) 234-5678", "555 345 6789"], [], null, null, null);
        _job = Job.Create(
            _provider.Id,
            _customer.Id,
            UtcNow.AddDays(-1),
            _provider.TimeZoneId,
            "12 Main St",
            "Fix kitchen sink",
            [new VisitInput(new DateOnly(2026, 12, 2), new TimeOnly(9, 0), new TimeOnly(10, 0), "Inspect the leak")]);

        if (_jobReadHasInvoice)
        {
            // An Invoice that exists only once the Job is read again after a lost save.
            Invoice.Create(_provider, _job, _customer, UtcNow, [new EstimateLineItemInput("Old", 1m, CatalogItemType.Service, TaxStatus.NotTaxable, 1)]);
        }

        if (_jobHasEstimate)
        {
            Estimate.Create(_provider, _job, _customer, UtcNow, [new EstimateLineItemInput("Old", 1m, CatalogItemType.Service, TaxStatus.NotTaxable, 1)]);
        }

        switch (_jobStatus)
        {
            case JobStatus.Canceled:
                _job.Cancel(new DateOnly(2026, 12, 1));
                break;
            case JobStatus.Completed:
                _job.Complete(new DateOnly(2026, 12, 1));
                break;
        }

        return _job;
    }

    private EstimateDetails Details(Guid estimateId) => new(
        estimateId,
        _job.Id,
        "E-0001",
        EstimateStatus.Draft,
        new DateOnly(2026, 12, 1),
        "Read back",
        null,
        null,
        "Fix kitchen sink",
        90m,
        "Sales tax",
        8.875m,
        7.99m,
        97.99m,
        0,
        [],
        new EstimateCompany(null, null, [], null),
        null,
        null,
        null,
        null,
        null);
}