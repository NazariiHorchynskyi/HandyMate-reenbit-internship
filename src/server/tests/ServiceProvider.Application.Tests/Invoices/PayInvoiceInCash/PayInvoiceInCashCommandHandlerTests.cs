using NSubstitute;

using ServiceProvider.Application.Customers;
using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Invoices;
using ServiceProvider.Application.Invoices.PayInvoiceInCash;
using ServiceProvider.Application.Jobs;
using ServiceProvider.Application.Providers.GetProvider;
using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Domain.Providers;
using ServiceProvider.Tests.Shared;

namespace ServiceProvider.Application.Tests.Invoices.PayInvoiceInCash;

/// <summary>
/// Paid in cash by the signed-in Provider (Story 5.9, Design Note 5.9-T1, decision 20): the checks in order (not found, not Pending
/// on <c>id</c>, a stale version), one save with the Invoice Paid in Cash and the Job completed on the same day, no event, and a lost
/// save is changed elsewhere with no repeat.
/// </summary>
public sealed class PayInvoiceInCashCommandHandlerTests
{
    private const string LosAngeles = "America/Los_Angeles";

    // 07:30 UTC on Dec 6 is 11:30 PM on Dec 5 in Los Angeles.
    private static readonly DateTimeOffset Now = new(2026, 12, 6, 7, 30, 0, TimeSpan.Zero);

    private readonly IInvoiceRepository _repository = Substitute.For<IInvoiceRepository>();
    private readonly IJobRepository _jobs = Substitute.For<IJobRepository>();
    private readonly ICustomerRepository _customers = Substitute.For<ICustomerRepository>();
    private readonly IProviderReader _providers = Substitute.For<IProviderReader>();
    private readonly IInvoiceReader _reader = Substitute.For<IInvoiceReader>();
    private readonly PayInvoiceInCashCommandHandler _handler;
    private readonly InvoiceDetails _readBack = Details();

    public PayInvoiceInCashCommandHandlerTests()
    {
        _handler = new PayInvoiceInCashCommandHandler(_repository, _jobs, _customers, _providers, _reader, new FixedTimeProvider(Now));
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(InvoiceSaveResult.Saved);
        _providers.FindTimeZoneAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns(LosAngeles);
        _reader.GetAsync(Arg.Any<Guid>(), Arg.Any<DateTimeOffset>(), Arg.Any<CancellationToken>()).Returns(_readBack);
    }

    [Fact]
    public async Task A_missing_or_another_Providers_Invoice_is_not_found_and_nothing_is_saved()
    {
        var result = await _handler.HandleAsync(new PayInvoiceInCashCommand(Guid.NewGuid(), 0), CancellationToken.None);

        Assert.Equal(PayInvoiceInCashStatus.NotFound, result.Status);
        await _repository.DidNotReceive().SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Theory]
    [InlineData(InvoiceStatus.Rejected)]
    [InlineData(InvoiceStatus.Paid)]
    [InlineData(InvoiceStatus.Canceled)]
    public async Task An_Invoice_that_is_not_Pending_is_not_pending_on_id_before_the_version_and_nothing_changes(InvoiceStatus status)
    {
        var (invoice, job) = Stored();
        Set(invoice, nameof(Invoice.Status), status);

        var result = await _handler.HandleAsync(new PayInvoiceInCashCommand(invoice.Id, invoice.Version + 5), CancellationToken.None);

        Assert.Equal(PayInvoiceInCashStatus.Invalid, result.Status);
        Assert.Equal([new InvoiceError(InvoiceErrorCodes.NotPending, "id")], result.Errors);
        Assert.Equal((status, (PaymentMethod?)null, JobStatus.Active), (invoice.Status, invoice.PaymentMethod, job.Status));
        await _repository.DidNotReceive().SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task A_stale_version_is_changed_elsewhere_and_nothing_changes()
    {
        var (invoice, job) = Stored();

        var older = await _handler.HandleAsync(new PayInvoiceInCashCommand(invoice.Id, invoice.Version - 1), CancellationToken.None);
        var newer = await _handler.HandleAsync(new PayInvoiceInCashCommand(invoice.Id, invoice.Version + 1), CancellationToken.None);

        Assert.Equal((PayInvoiceInCashStatus.ChangedElsewhere, PayInvoiceInCashStatus.ChangedElsewhere), (older.Status, newer.Status));
        Assert.Equal((InvoiceStatus.Pending, JobStatus.Active), (invoice.Status, job.Status));
        await _repository.DidNotReceive().SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task Paid_in_cash_saves_once_the_Invoice_Paid_in_Cash_and_the_Job_Completed_on_the_Providers_day_with_no_event_also_with_no_link(bool withLink)
    {
        var (invoice, job) = Stored(withLink);
        job.Update("Fix bathroom sink", "9 New Rd");
        var version = invoice.Version;
        var jobVersion = job.Version;

        var result = await _handler.HandleAsync(new PayInvoiceInCashCommand(invoice.Id, version), CancellationToken.None);

        Assert.Equal(PayInvoiceInCashStatus.Paid, result.Status);
        Assert.Same(_readBack, result.Invoice);
        Assert.Equal(
            (InvoiceStatus.Paid, PaymentMethod.Cash, new DateOnly(2026, 12, 5), (DateTimeOffset?)Now, version + 1),
            (invoice.Status, invoice.PaymentMethod, invoice.PaidOn, invoice.PaidAt, invoice.Version));
        Assert.Equal(
            ("Fix bathroom sink", "9 New Rd", "Test Customer", "5552345678"),
            (invoice.JobTitle, invoice.Address, invoice.CustomerName, invoice.CustomerPhone));
        Assert.Equal((JobStatus.Completed, new DateOnly(2026, 12, 5), jobVersion + 1), (job.Status, job.PaidOn, job.Version));
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
        await _reader.Received(1).GetAsync(invoice.Id, Now, Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task A_Job_that_is_gone_is_not_found_and_one_that_is_not_Active_is_changed_elsewhere_and_nothing_is_saved()
    {
        var (invoice, job) = Stored();
        _jobs.FindToCompleteAsync(invoice.JobId, Arg.Any<CancellationToken>()).Returns((Job?)null);

        var gone = await _handler.HandleAsync(new PayInvoiceInCashCommand(invoice.Id, invoice.Version), CancellationToken.None);

        _jobs.FindToCompleteAsync(invoice.JobId, Arg.Any<CancellationToken>()).Returns(job);
        job.Cancel(new DateOnly(2026, 12, 1), TestDocumentDetails.Any);
        Set(invoice, nameof(Invoice.Status), InvoiceStatus.Pending);
        var notActive = await _handler.HandleAsync(new PayInvoiceInCashCommand(invoice.Id, invoice.Version), CancellationToken.None);

        Assert.Equal((PayInvoiceInCashStatus.NotFound, PayInvoiceInCashStatus.ChangedElsewhere), (gone.Status, notActive.Status));
        Assert.Equal(InvoiceStatus.Pending, invoice.Status);
        await _repository.DidNotReceive().SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task A_Customer_gone_meanwhile_is_changed_elsewhere_and_nothing_is_saved()
    {
        var (invoice, job) = Stored();
        _customers.FindAsync(job.CustomerId, Arg.Any<CancellationToken>()).Returns((Customer?)null);

        var result = await _handler.HandleAsync(new PayInvoiceInCashCommand(invoice.Id, invoice.Version), CancellationToken.None);

        Assert.Equal((PayInvoiceInCashStatus.ChangedElsewhere, InvoiceStatus.Pending), (result.Status, invoice.Status));
        await _repository.DidNotReceive().SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task A_lost_save_is_changed_elsewhere_with_no_repeat_and_no_read_back()
    {
        var (invoice, _) = Stored();
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(InvoiceSaveResult.ChangedElsewhere);

        var result = await _handler.HandleAsync(new PayInvoiceInCashCommand(invoice.Id, invoice.Version), CancellationToken.None);

        Assert.Equal(PayInvoiceInCashStatus.ChangedElsewhere, result.Status);
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
        await _reader.DidNotReceive().GetAsync(Arg.Any<Guid>(), Arg.Any<DateTimeOffset>(), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task A_saved_payment_whose_read_back_finds_nothing_is_not_found()
    {
        var (invoice, _) = Stored();
        _reader.GetAsync(Arg.Any<Guid>(), Arg.Any<DateTimeOffset>(), Arg.Any<CancellationToken>()).Returns((InvoiceDetails?)null);

        var result = await _handler.HandleAsync(new PayInvoiceInCashCommand(invoice.Id, invoice.Version), CancellationToken.None);

        Assert.Equal(PayInvoiceInCashStatus.NotFound, result.Status);
    }

    private (Invoice Invoice, Job Job) Stored(bool withLink = true)
    {
        var created = Now.AddDays(-8);
        var provider = Provider.Create(Guid.NewGuid(), created, LosAngeles);
        var customer = Customer.Create(provider.Id, created, "Test Customer", "customer@example.com", ["5552345678"], [], null, null, null);
        var job = Job.Create(
            provider.Id,
            customer.Id,
            created,
            LosAngeles,
            "12 Main St",
            "Fix kitchen sink",
            [new VisitInput(new DateOnly(2026, 12, 20), new TimeOnly(9, 0), new TimeOnly(10, 0), "Fix the leak")]);
        var invoice = Invoice.Create(provider, job, customer, created, [new EstimateLineItemInput("Valve", 45m, CatalogItemType.Material, TaxStatus.NotTaxable, 2)]);
        if (withLink)
        {
            invoice.GenerateLink(created);
        }

        _repository.FindAsync(invoice.Id, Arg.Any<CancellationToken>()).Returns(invoice);
        _jobs.FindToCompleteAsync(invoice.JobId, Arg.Any<CancellationToken>()).Returns(job);
        _customers.FindAsync(job.CustomerId, Arg.Any<CancellationToken>()).Returns(customer);
        return (invoice, job);
    }

    private static void Set<T>(Invoice invoice, string property, T value) => typeof(Invoice).GetProperty(property)!.SetValue(invoice, value);

    private static InvoiceDetails Details() => new(
        Guid.NewGuid(), Guid.NewGuid(), "I-0001", InvoiceStatus.Paid, new DateOnly(2026, 11, 28), "Test Customer", null, null,
        "Fix kitchen sink", 90m, null, null, null, 90m, 1, [], new DocumentCompany(null, null, [], null));
}