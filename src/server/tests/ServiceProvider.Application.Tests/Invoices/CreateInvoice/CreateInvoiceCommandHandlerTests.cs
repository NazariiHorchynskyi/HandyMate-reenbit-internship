using NSubstitute;

using ServiceProvider.Application.Customers;
using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Invoices;
using ServiceProvider.Application.Invoices.CreateInvoice;
using ServiceProvider.Application.Jobs;
using ServiceProvider.Application.Providers;
using ServiceProvider.Application.Realtime;
using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Application.Tests.Invoices.CreateInvoice;

/// <summary>
/// Making the Invoice of a Job directly (Story 5.2, Design Note 5.2-T1, section 2). Each repository read gives a fresh Provider,
/// Customer and Job, as a real one does after a failed save forgot what it tracked.
/// </summary>
public sealed partial class CreateInvoiceCommandHandlerTests
{
    // 05:00 UTC on Dec 2 is still Dec 1 in Chicago and already Dec 2 in New York.
    private static readonly DateTimeOffset UtcNow = new(2026, 12, 2, 5, 0, 0, TimeSpan.Zero);
    private static readonly EstimateItemInput Valve = new("Valve", 45m, CatalogItemType.Material, true, 2);

    private readonly IJobRepository _jobRepository = Substitute.For<IJobRepository>();
    private readonly IInvoiceRepository _repository = Substitute.For<IInvoiceRepository>();
    private readonly ICustomerRepository _customerRepository = Substitute.For<ICustomerRepository>();
    private readonly IProviderRepository _providerRepository = Substitute.For<IProviderRepository>();
    private readonly IInvoiceReader _reader = Substitute.For<IInvoiceReader>();
    private readonly ICurrentProvider _currentProvider = Substitute.For<ICurrentProvider>();
    private readonly IRealtimePublisher _realtime = Substitute.For<IRealtimePublisher>();
    private readonly CreateInvoiceCommandHandler _handler;
    private readonly List<Invoice> _added = [];
    private Provider _provider = null!;
    private Customer _customer = null!;
    private Job _job = null!;
    private JobStatus _jobStatus = JobStatus.Active;
    private decimal _taxRate = 8.875m;
    private bool _jobHasEstimate;
    private bool _jobHasInvoice;

    public CreateInvoiceCommandHandlerTests()
    {
        _currentProvider.ProviderId.Returns(Guid.NewGuid());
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
        _customerRepository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns(_ => _customer);
        _repository.When(repository => repository.Add(Arg.Any<Invoice>())).Do(call => _added.Add(call.Arg<Invoice>()));
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(InvoiceSaveResult.Saved);
        _reader.GetAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns(call => Details(call.Arg<Guid>()));
        _handler = new CreateInvoiceCommandHandler(
            _jobRepository, _repository, _customerRepository, _providerRepository, _reader, _currentProvider, new FixedTimeProvider(UtcNow), _realtime);
    }

    [Fact]
    public async Task Adds_one_Pending_Invoice_with_the_next_number_saves_once_and_answers_the_Invoice_read_back()
    {
        var result = await _handler.HandleAsync(new CreateInvoiceCommand(Guid.NewGuid(), [Valve]), CancellationToken.None);

        var invoice = Assert.Single(_added);
        Assert.Equal(CreateInvoiceStatus.Created, result.Status);
        Assert.Equal(invoice.Id, result.Invoice!.Id);
        Assert.Equal("Read back", result.Invoice.CustomerName);
        Assert.Equal(InvoiceStatus.Pending, invoice.Status);
        Assert.Equal("I-0001", invoice.Number);
        Assert.Equal((1, 0), (_provider.LastInvoiceNumber, _provider.LastEstimateNumber));
        Assert.Equal((_job.Id, _provider.Id), (invoice.JobId, invoice.ProviderId));
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
        await _reader.Received(1).GetAsync(invoice.Id, Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task The_Invoice_copies_the_Customer_and_the_Job_address_stores_the_tax_and_the_money_and_is_dated_in_the_Providers_time_zone()
    {
        await _handler.HandleAsync(
            new CreateInvoiceCommand(Guid.NewGuid(), [Valve, new EstimateItemInput(" Labor ", 80.5m, CatalogItemType.Service, false, 1)]),
            CancellationToken.None);

        var invoice = Assert.Single(_added);
        Assert.Equal(("Linda Carter", "5552345678", "12 Main St", new DateOnly(2026, 12, 1)), (invoice.CustomerName, invoice.CustomerPhone, invoice.Address, invoice.CreatedOn));
        Assert.Equal(("Sales tax", 8.875m), (invoice.TaxName, invoice.TaxRate));
        Assert.Equal((170.5m, 7.99m, 178.49m), (invoice.Subtotal, invoice.Tax, invoice.Total));
        Assert.Equal(["Valve", "Labor"], invoice.Items.Select(item => item.Name));
        Assert.Equal([TaxStatus.Taxable, TaxStatus.NotTaxable], invoice.Items.Select(item => item.TaxStatus));
    }

    [Fact]
    public async Task A_missing_or_another_Providers_Job_is_not_found_and_nothing_else_is_asked()
    {
        _jobRepository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns((Job?)null);

        var result = await _handler.HandleAsync(new CreateInvoiceCommand(Guid.NewGuid(), [Valve]), CancellationToken.None);

        Assert.Equal(CreateInvoiceStatus.NotFound, result.Status);
        Assert.Empty(_added);
        await _customerRepository.DidNotReceiveWithAnyArgs().FindAsync(default, default);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task The_checks_run_in_order_lock_completed_Estimate_Invoice_and_each_answers_on_jobId_with_nothing_saved()
    {
        _taxRate = 0m;
        _jobStatus = JobStatus.Canceled;
        _jobHasEstimate = true;
        _jobHasInvoice = true;

        var canceled = await _handler.HandleAsync(new CreateInvoiceCommand(Guid.NewGuid(), []), CancellationToken.None);
        _jobStatus = JobStatus.Completed;
        var completed = await _handler.HandleAsync(new CreateInvoiceCommand(Guid.NewGuid(), []), CancellationToken.None);
        _jobStatus = JobStatus.Active;
        _jobHasInvoice = false;
        var estimate = await _handler.HandleAsync(new CreateInvoiceCommand(Guid.NewGuid(), []), CancellationToken.None);
        _jobHasEstimate = false;
        _jobHasInvoice = true;
        var invoice = await _handler.HandleAsync(new CreateInvoiceCommand(Guid.NewGuid(), []), CancellationToken.None);

        Assert.Equal([new EstimateError(JobErrorCodes.JobLocked, "jobId")], canceled.Errors);
        Assert.Equal([new EstimateError(JobErrorCodes.CompletedLocked, "jobId")], completed.Errors);
        Assert.Equal([new EstimateError(InvoiceErrorCodes.EstimateExists, "jobId")], estimate.Errors);
        Assert.All(new[] { canceled, completed, estimate }, result => Assert.Equal(CreateInvoiceStatus.Invalid, result.Status));
        Assert.Equal(CreateInvoiceStatus.AlreadyExists, invoice.Status);
        Assert.Empty(invoice.Errors);
        Assert.Empty(_added);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task A_Job_with_both_an_Estimate_and_an_Invoice_answers_estimate_exists()
    {
        _jobHasInvoice = true;
        _jobHasEstimate = true;

        var result = await _handler.HandleAsync(new CreateInvoiceCommand(Guid.NewGuid(), [Valve]), CancellationToken.None);

        Assert.Equal([new EstimateError(InvoiceErrorCodes.EstimateExists, "jobId")], result.Errors);
    }

    [Fact]
    public async Task The_items_are_checked_after_the_Job_none_then_too_many_alone_then_every_field_then_the_tax_rate()
    {
        _taxRate = 0m;
        var none = await _handler.HandleAsync(new CreateInvoiceCommand(Guid.NewGuid(), null), CancellationToken.None);
        var tooMany = await _handler.HandleAsync(
            new CreateInvoiceCommand(Guid.NewGuid(), [new EstimateItemInput(" ", -1m, null, null, 0), .. Enumerable.Repeat(Valve, 20)]),
            CancellationToken.None);
        var fields = await _handler.HandleAsync(
            new CreateInvoiceCommand(Guid.NewGuid(), [Valve, new EstimateItemInput(" ", -1m, null, null, 0)]),
            CancellationToken.None);
        var tax = await _handler.HandleAsync(new CreateInvoiceCommand(Guid.NewGuid(), [Valve]), CancellationToken.None);

        Assert.Equal([new EstimateError(EstimateErrorCodes.ItemsRequired, "items")], none.Errors);
        Assert.Equal([new EstimateError(EstimateErrorCodes.TooManyItems, "items")], tooMany.Errors);
        Assert.Equal(
            [
                ("items[1].name", EstimateItemErrorCodes.NameRequired),
                ("items[1].unitPrice", EstimateItemErrorCodes.PriceOutOfRange),
                ("items[1].type", EstimateItemErrorCodes.TypeRequired),
                ("items[1].taxable", EstimateItemErrorCodes.TaxableRequired),
                ("items[1].quantity", EstimateItemErrorCodes.QuantityOutOfRange),
            ],
            fields.Errors.Select(error => (error.Field, error.Code)));
        Assert.Equal([new EstimateError(EstimateErrorCodes.TaxRateRequired, "items")], tax.Errors);
        Assert.Empty(_added);
        Assert.Equal(0, _provider.LastInvoiceNumber);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task No_Taxable_item_and_no_tax_rate_saves_with_no_tax()
    {
        _taxRate = 0m;

        var result = await _handler.HandleAsync(
            new CreateInvoiceCommand(Guid.NewGuid(), [Valve with { Taxable = false }]), CancellationToken.None);

        Assert.Equal(CreateInvoiceStatus.Created, result.Status);
        var invoice = Assert.Single(_added);
        Assert.Equal((null, null, null, 90m, 90m), (invoice.TaxName, invoice.TaxRate, invoice.Tax, invoice.Subtotal, invoice.Total));
    }

    [Fact]
    public async Task Twenty_Line_items_are_saved()
    {
        var result = await _handler.HandleAsync(new CreateInvoiceCommand(Guid.NewGuid(), [.. Enumerable.Repeat(Valve, 20)]), CancellationToken.None);

        Assert.Equal(CreateInvoiceStatus.Created, result.Status);
        Assert.Equal(20, Assert.Single(_added).Items.Count);
    }

    [Fact]
    public async Task A_save_refused_because_the_Job_has_an_Invoice_now_is_already_exists_with_no_read_back()
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(InvoiceSaveResult.AlreadyExists);

        var result = await _handler.HandleAsync(new CreateInvoiceCommand(Guid.NewGuid(), [Valve]), CancellationToken.None);

        Assert.Equal(CreateInvoiceStatus.AlreadyExists, result.Status);
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
        await _reader.DidNotReceiveWithAnyArgs().GetAsync(default, default);
    }

    [Fact]
    public async Task A_lost_save_finds_the_Estimate_that_won_and_is_estimate_exists()
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(_ =>
        {
            // An Estimate was made on another device while this save lost: the Job read again has it.
            _jobHasEstimate = true;
            return InvoiceSaveResult.ChangedElsewhere;
        });

        var result = await _handler.HandleAsync(new CreateInvoiceCommand(Guid.NewGuid(), [Valve]), CancellationToken.None);

        Assert.Equal(CreateInvoiceStatus.Invalid, result.Status);
        Assert.Equal([new EstimateError(InvoiceErrorCodes.EstimateExists, "jobId")], result.Errors);
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
        await _reader.DidNotReceiveWithAnyArgs().GetAsync(default, default);
    }

    // Decision H (Story 5.2): the save also checks the Job's Version; a Job canceled or completed meanwhile is told apart.
    [Fact]
    public async Task The_Jobs_Version_is_guarded_once_for_the_Job_that_was_read_before_the_save_and_not_when_a_check_refuses()
    {
        await _handler.HandleAsync(new CreateInvoiceCommand(Guid.NewGuid(), [Valve]), CancellationToken.None);

        _jobRepository.Received(1).GuardVersion(_job);
        // The guard is set before the save, or the save would not check the Job's Version.
        Received.InOrder(() =>
        {
            _jobRepository.GuardVersion(_job);
            _repository.SaveChangesAsync(Arg.Any<CancellationToken>());
        });
        _jobRepository.ClearReceivedCalls();
        await _handler.HandleAsync(new CreateInvoiceCommand(Guid.NewGuid(), []), CancellationToken.None);
        _jobHasInvoice = true;
        await _handler.HandleAsync(new CreateInvoiceCommand(Guid.NewGuid(), [Valve]), CancellationToken.None);

        _jobRepository.DidNotReceiveWithAnyArgs().GuardVersion(default!);
    }

    [Theory]
    [InlineData(JobStatus.Canceled, JobErrorCodes.JobLocked)]
    [InlineData(JobStatus.Completed, JobErrorCodes.CompletedLocked)]
    public async Task A_lost_save_finds_the_Job_locked_meanwhile_and_is_job_locked_or_completed_locked_on_jobId_before_the_documents(JobStatus status, string code)
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(_ =>
        {
            _jobStatus = status;
            _jobHasEstimate = true;
            return InvoiceSaveResult.ChangedElsewhere;
        });

        var result = await _handler.HandleAsync(new CreateInvoiceCommand(Guid.NewGuid(), [Valve]), CancellationToken.None);

        Assert.Equal(CreateInvoiceStatus.Invalid, result.Status);
        Assert.Equal([new EstimateError(code, "jobId")], result.Errors);
        await _reader.DidNotReceiveWithAnyArgs().GetAsync(default, default);
    }

    [Fact]
    public async Task A_lost_save_finds_the_Invoice_that_won_and_is_already_exists()
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(_ =>
        {
            _jobHasInvoice = true;
            return InvoiceSaveResult.ChangedElsewhere;
        });

        var result = await _handler.HandleAsync(new CreateInvoiceCommand(Guid.NewGuid(), [Valve]), CancellationToken.None);

        Assert.Equal(CreateInvoiceStatus.AlreadyExists, result.Status);
    }

    [Fact]
    public async Task A_lost_save_with_the_Job_gone_is_not_found()
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(_ =>
        {
            _jobRepository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns((Job?)null);
            return InvoiceSaveResult.ChangedElsewhere;
        });

        var result = await _handler.HandleAsync(new CreateInvoiceCommand(Guid.NewGuid(), [Valve]), CancellationToken.None);

        Assert.Equal(CreateInvoiceStatus.NotFound, result.Status);
    }

    [Fact]
    public async Task A_lost_save_with_nothing_new_on_the_Job_is_changed_elsewhere_without_a_repeat()
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(InvoiceSaveResult.ChangedElsewhere);

        var result = await _handler.HandleAsync(new CreateInvoiceCommand(Guid.NewGuid(), [Valve]), CancellationToken.None);

        Assert.Equal(CreateInvoiceStatus.ChangedElsewhere, result.Status);
        Assert.Null(result.Invoice);
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
        await _reader.DidNotReceiveWithAnyArgs().GetAsync(default, default);
    }

    [Fact]
    public async Task Without_a_signed_in_Provider_it_throws()
    {
        _currentProvider.ProviderId.Returns((Guid?)null);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _handler.HandleAsync(new CreateInvoiceCommand(Guid.NewGuid(), [Valve]), CancellationToken.None));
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

        var oldItem = new EstimateLineItemInput("Old", 1m, CatalogItemType.Service, TaxStatus.NotTaxable, 1);
        if (_jobHasInvoice)
        {
            // Made before the Estimate, as a Job with both comes from an approval; the numbers don't matter here.
            Invoice.Create(_provider, _job, _customer, UtcNow, [oldItem]);
        }

        if (_jobHasEstimate)
        {
            Estimate.Create(_provider, _job, _customer, UtcNow, [oldItem]);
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

    private InvoiceDetails Details(Guid invoiceId) => new(
        invoiceId,
        _job.Id,
        "I-0001",
        InvoiceStatus.Pending,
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
        new DocumentCompany(null, "Acme Plumbing", ["5551112222"], null));
}