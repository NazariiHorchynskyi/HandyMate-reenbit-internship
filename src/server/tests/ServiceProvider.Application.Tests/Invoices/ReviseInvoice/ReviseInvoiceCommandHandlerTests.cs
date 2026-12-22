using NSubstitute;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Invoices;
using ServiceProvider.Application.Invoices.ReviseInvoice;
using ServiceProvider.Application.Providers;
using ServiceProvider.Application.Realtime;
using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Application.Tests.Invoices.ReviseInvoice;

/// <summary>
/// Revising a Rejected Invoice (Story 5.11, Design Note 5.10/5.11-T1, decision 3). The checks run in this order: not found, a stale
/// version, not Rejected, no items, too many items, every item field, then the tax rate; a lost save is not repeated. Each
/// repository read gives a fresh Invoice, as a real one does after a failed save forgot what it tracked.
/// </summary>
public sealed partial class ReviseInvoiceCommandHandlerTests
{
    private const string Chicago = "America/Chicago";
    private static readonly DateTimeOffset UtcNow = new(2026, 12, 4, 5, 0, 0, TimeSpan.Zero);
    private static readonly EstimateItemInput Valve = new("Valve", 45m, CatalogItemType.Material, true, 2);
    private static readonly EstimateItemInput Labor = new("Labor", 80.5m, CatalogItemType.Service, false, 1);

    private readonly IInvoiceRepository _repository = Substitute.For<IInvoiceRepository>();
    private readonly IProviderRepository _providerRepository = Substitute.For<IProviderRepository>();
    private readonly IInvoiceReader _reader = Substitute.For<IInvoiceReader>();
    private readonly ICurrentProvider _currentProvider = Substitute.For<ICurrentProvider>();
    private readonly IRealtimePublisher _realtime = Substitute.For<IRealtimePublisher>();
    private readonly ReviseInvoiceCommandHandler _handler;
    private readonly Guid _providerId = Guid.NewGuid();
    private Invoice _invoice = null!;
    private Provider _provider = null!;
    private Job _job = null!;
    private decimal _taxRate = 8.875m;
    private InvoiceStatus _status = InvoiceStatus.Rejected;

    public ReviseInvoiceCommandHandlerTests()
    {
        _currentProvider.ProviderId.Returns(_providerId);
        _providerRepository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns(_ => _provider);
        _repository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns(_ => NewInvoice());
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(InvoiceSaveResult.Saved);
        _reader.GetAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns(call => Details(call.Arg<Guid>()));
        _reader.GetAsync(Arg.Any<Guid>(), Arg.Any<DateTimeOffset>(), Arg.Any<CancellationToken>()).Returns(call => Details(call.Arg<Guid>()));
        _handler = new ReviseInvoiceCommandHandler(_repository, _providerRepository, _reader, _currentProvider, new FixedClock(UtcNow), _realtime);
    }

    [Fact]
    public async Task Replaces_the_items_makes_the_Invoice_Pending_with_a_new_7_days_keeps_the_comment_saves_once_and_answers_the_Invoice_read_back()
    {
        var result = await _handler.HandleAsync(new ReviseInvoiceCommand(Guid.NewGuid(), [Labor, Valve], 1), CancellationToken.None);

        Assert.Equal(ReviseInvoiceStatus.Changed, result.Status);
        Assert.Equal(_invoice.Id, result.Invoice!.Id);
        Assert.Equal("Read back", result.Invoice.CustomerName);
        Assert.Equal(["Labor", "Valve"], _invoice.Items.Select(item => item.Name));
        Assert.Equal((InvoiceStatus.Pending, 2, (DateOnly?)null, "Too high"), (_invoice.Status, _invoice.Version, _invoice.RejectedOn, _invoice.CustomerComment));
        Assert.Equal(UtcNow.AddDays(7), _invoice.LinkExpiresAt);
        Assert.Equal(1, _provider.LastInvoiceNumber);
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
        _repository.DidNotReceiveWithAnyArgs().Add(default!);
        _repository.DidNotReceiveWithAnyArgs().Remove(default!);
    }

    [Fact]
    public async Task The_tax_and_the_money_come_from_the_Providers_current_settings()
    {
        _taxRate = 9m;

        await _handler.HandleAsync(new ReviseInvoiceCommand(Guid.NewGuid(), [Valve, Labor], 1), CancellationToken.None);

        Assert.Equal(("Sales tax", 9m), (_invoice.TaxName, _invoice.TaxRate));
        Assert.Equal((170.5m, 8.10m, 178.60m), (_invoice.Subtotal, _invoice.Tax, _invoice.Total));
    }

    [Fact]
    public async Task The_same_items_as_stored_are_allowed()
    {
        var result = await _handler.HandleAsync(
            new ReviseInvoiceCommand(Guid.NewGuid(), [new EstimateItemInput("Old", 1m, CatalogItemType.Service, false, 1)], 1), CancellationToken.None);

        Assert.Equal(ReviseInvoiceStatus.Changed, result.Status);
        Assert.Equal((InvoiceStatus.Pending, 2, 1m), (_invoice.Status, _invoice.Version, _invoice.Total));
    }

    [Fact]
    public async Task A_missing_deleted_or_another_Providers_Invoice_is_not_found_and_saves_nothing()
    {
        _repository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns((Invoice?)null);

        var result = await _handler.HandleAsync(new ReviseInvoiceCommand(Guid.NewGuid(), [], 1), CancellationToken.None);

        Assert.Equal(ReviseInvoiceStatus.NotFound, result.Status);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task A_version_that_is_not_the_Invoices_is_changed_elsewhere_before_the_status_and_the_items_are_checked()
    {
        _status = InvoiceStatus.Paid;

        var result = await _handler.HandleAsync(new ReviseInvoiceCommand(Guid.NewGuid(), [], 5), CancellationToken.None);

        Assert.Equal(ReviseInvoiceStatus.ChangedElsewhere, result.Status);
        Assert.Empty(result.Errors);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Theory]
    [InlineData(InvoiceStatus.Pending)]
    [InlineData(InvoiceStatus.Paid)]
    [InlineData(InvoiceStatus.Canceled)]
    public async Task An_Invoice_that_is_not_Rejected_is_not_revisable_on_id_before_the_items_are_checked(InvoiceStatus status)
    {
        _status = status;
        var version = status == InvoiceStatus.Pending ? 0 : 1;

        var result = await _handler.HandleAsync(new ReviseInvoiceCommand(Guid.NewGuid(), [], version), CancellationToken.None);

        Assert.Equal(ReviseInvoiceStatus.Invalid, result.Status);
        Assert.Equal([new EstimateError(InvoiceErrorCodes.NotRevisable, "id")], result.Errors);
        Assert.Equal((status, version), (_invoice.Status, _invoice.Version));
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task No_items_and_too_many_items_are_reported_alone_on_items()
    {
        var none = await _handler.HandleAsync(new ReviseInvoiceCommand(Guid.NewGuid(), [], 1), CancellationToken.None);
        var missing = await _handler.HandleAsync(new ReviseInvoiceCommand(Guid.NewGuid(), null, 1), CancellationToken.None);
        var tooMany = await _handler.HandleAsync(
            new ReviseInvoiceCommand(Guid.NewGuid(), [.. Enumerable.Repeat(Valve, EstimateRules.MaxItems + 1)], 1), CancellationToken.None);

        Assert.Equal([new EstimateError(EstimateErrorCodes.ItemsRequired, "items")], none.Errors);
        Assert.Equal([new EstimateError(EstimateErrorCodes.ItemsRequired, "items")], missing.Errors);
        Assert.Equal([new EstimateError(EstimateErrorCodes.TooManyItems, "items")], tooMany.Errors);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task Every_bad_item_field_is_reported_at_once_and_the_Invoice_stays_Rejected_with_the_old_items()
    {
        var result = await _handler.HandleAsync(
            new ReviseInvoiceCommand(Guid.NewGuid(), [Valve with { Name = " " }, Labor, Valve with { Quantity = 0 }], 1), CancellationToken.None);

        Assert.Equal(ReviseInvoiceStatus.Invalid, result.Status);
        Assert.Equal(
            [
                new EstimateError(EstimateItemErrorCodes.NameRequired, "items[0].name"),
                new EstimateError(EstimateItemErrorCodes.QuantityOutOfRange, "items[2].quantity"),
            ],
            result.Errors);
        Assert.Equal(["Old"], _invoice.Items.Select(item => item.Name));
        Assert.Equal((InvoiceStatus.Rejected, 1), (_invoice.Status, _invoice.Version));
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task A_Taxable_item_with_a_tax_rate_of_0_is_tax_rate_required_on_items_and_nothing_changes()
    {
        _taxRate = 0m;

        var result = await _handler.HandleAsync(new ReviseInvoiceCommand(Guid.NewGuid(), [Valve], 1), CancellationToken.None);

        Assert.Equal(ReviseInvoiceStatus.Invalid, result.Status);
        Assert.Equal([new EstimateError(EstimateErrorCodes.TaxRateRequired, "items")], result.Errors);
        Assert.Equal(["Old"], _invoice.Items.Select(item => item.Name));
        Assert.Equal(InvoiceStatus.Rejected, _invoice.Status);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task A_save_that_lost_a_race_is_changed_elsewhere_and_is_not_repeated_or_read_back()
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(InvoiceSaveResult.ChangedElsewhere);

        var result = await _handler.HandleAsync(new ReviseInvoiceCommand(Guid.NewGuid(), [Valve], 1), CancellationToken.None);

        Assert.Equal(ReviseInvoiceStatus.ChangedElsewhere, result.Status);
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
        await _reader.DidNotReceiveWithAnyArgs().GetAsync(default, default, default);
        await _reader.DidNotReceiveWithAnyArgs().GetAsync(default, default);
        Assert.Empty(_realtime.ReceivedCalls());
    }

    [Fact]
    public async Task An_Invoice_deleted_right_after_the_save_is_not_found()
    {
        _reader.GetAsync(Arg.Any<Guid>(), Arg.Any<DateTimeOffset>(), Arg.Any<CancellationToken>()).Returns((InvoiceDetails?)null);
        _reader.GetAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns((InvoiceDetails?)null);

        var result = await _handler.HandleAsync(new ReviseInvoiceCommand(Guid.NewGuid(), [Valve], 1), CancellationToken.None);

        Assert.Equal(ReviseInvoiceStatus.NotFound, result.Status);
    }

    [Fact]
    public async Task Without_a_signed_in_Provider_it_throws()
    {
        _currentProvider.ProviderId.Returns((Guid?)null);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _handler.HandleAsync(new ReviseInvoiceCommand(Guid.NewGuid(), [Valve], 1), CancellationToken.None));
    }

    // A fresh Provider, Customer, Job and Invoice with the item "Old" and a link made two days ago, in the status the test set:
    // Pending is version 0; Rejected, Paid and Canceled are version 1.
    private Invoice NewInvoice()
    {
        var created = UtcNow.AddDays(-2);
        _provider = Provider.Create(_providerId, created, Chicago);
        if (_taxRate > 0m)
        {
            _provider.UpdateTaxAndTimeZone(TaxSettings.Create("Sales tax", _taxRate), Chicago);
        }

        var customer = Customer.Create(_provider.Id, created, "Linda Carter", "linda@example.com", ["(555) 234-5678"], [], null, null, null);
        _job = Job.Create(
            _provider.Id,
            customer.Id,
            created,
            _provider.TimeZoneId,
            "12 Main St",
            "Fix kitchen sink",
            [new VisitInput(new DateOnly(2026, 12, 5), new TimeOnly(9, 0), new TimeOnly(10, 0), "Inspect the leak")]);
        _invoice = Invoice.Create(
            _provider, _job, customer, created, [new EstimateLineItemInput("Old", 1m, CatalogItemType.Service, TaxStatus.NotTaxable, 1)]);
        _invoice.GenerateLink(created);

        switch (_status)
        {
            case InvoiceStatus.Rejected:
                _invoice.Reject("Too high", UtcNow.AddDays(-1), Chicago);
                break;
            case InvoiceStatus.Paid:
                _invoice.Pay(UtcNow.AddDays(-1), Chicago);
                break;
            case InvoiceStatus.Canceled:
                _invoice.Cancel();
                break;
            default:
                break;
        }

        return _invoice;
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
        2,
        [],
        new DocumentCompany(null, null, [], null));

    private sealed class FixedClock(DateTimeOffset utcNow) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => utcNow;
    }
}