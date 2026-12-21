using NSubstitute;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Estimates.UpdateEstimate;
using ServiceProvider.Application.Providers;
using ServiceProvider.Application.Realtime;
using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Application.Tests.Estimates.UpdateEstimate;

/// <summary>
/// Editing a Draft Estimate (Story 4.4, Design Note 4.4-T1, section 2). The checks run in this order: not found, a stale
/// version, not a Draft, no items, too many items, every item field, then the tax rate. Each repository read gives a fresh
/// Estimate, as a real one does after a failed save forgot what it tracked.
/// </summary>
public sealed partial class UpdateEstimateCommandHandlerTests
{
    private static readonly DateTimeOffset UtcNow = new(2026, 12, 2, 5, 0, 0, TimeSpan.Zero);
    private static readonly EstimateItemInput Valve = new("Valve", 45m, CatalogItemType.Material, true, 2);
    private static readonly EstimateItemInput Labor = new("Labor", 80.5m, CatalogItemType.Service, false, 1);

    private readonly IEstimateRepository _repository = Substitute.For<IEstimateRepository>();
    private readonly IProviderRepository _providerRepository = Substitute.For<IProviderRepository>();
    private readonly IEstimateReader _reader = Substitute.For<IEstimateReader>();
    private readonly ICurrentProvider _currentProvider = Substitute.For<ICurrentProvider>();
    private readonly IRealtimePublisher _realtime = Substitute.For<IRealtimePublisher>();
    private readonly UpdateEstimateCommandHandler _handler;
    private readonly Guid _providerId = Guid.NewGuid();
    private Estimate _estimate = null!;
    private Provider _provider = null!;
    private Job _job = null!;
    private decimal _taxRate = 8.875m;
    private bool _canceled;

    public UpdateEstimateCommandHandlerTests()
    {
        _currentProvider.ProviderId.Returns(_providerId);
        _providerRepository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns(_ => _provider);
        _repository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns(_ => NewEstimate());
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(EstimateSaveResult.Saved);
        _reader.GetAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns(call => Details(call.Arg<Guid>()));
        _handler = new UpdateEstimateCommandHandler(
            _repository, _providerRepository, _reader, _currentProvider, new FixedTimeProvider(UtcNow), _realtime);
    }

    [Fact]
    public async Task Replaces_the_items_raises_the_version_saves_once_and_answers_the_Estimate_read_back()
    {
        var result = await _handler.HandleAsync(new UpdateEstimateCommand(Guid.NewGuid(), [Labor, Valve], 0), CancellationToken.None);

        Assert.Equal(UpdateEstimateStatus.Changed, result.Status);
        Assert.Equal(_estimate.Id, result.Estimate!.Id);
        Assert.Equal("Read back", result.Estimate.CustomerName);
        Assert.Equal(["Labor", "Valve"], _estimate.Items.Select(item => item.Name));
        Assert.Equal(1, _estimate.Version);
        Assert.Equal(1, _provider.LastEstimateNumber);
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
        await _reader.Received(1).GetAsync(_estimate.Id, Arg.Any<CancellationToken>());
        _repository.DidNotReceiveWithAnyArgs().Add(default!);
        _repository.DidNotReceiveWithAnyArgs().Remove(default!);
    }

    [Fact]
    public async Task The_tax_and_the_money_come_from_the_Providers_current_settings()
    {
        _taxRate = 9m;

        await _handler.HandleAsync(new UpdateEstimateCommand(Guid.NewGuid(), [Valve, Labor], 0), CancellationToken.None);

        Assert.Equal(("Sales tax", 9m), (_estimate.TaxName, _estimate.TaxRate));
        Assert.Equal((170.5m, 8.10m, 178.60m), (_estimate.Subtotal, _estimate.Tax, _estimate.Total));
    }

    [Fact]
    public async Task Items_with_no_Taxable_item_save_with_no_tax_even_with_a_tax_rate_of_0()
    {
        _taxRate = 0m;

        var result = await _handler.HandleAsync(new UpdateEstimateCommand(Guid.NewGuid(), [Labor], 0), CancellationToken.None);

        Assert.Equal(UpdateEstimateStatus.Changed, result.Status);
        Assert.Equal((null, null, null), (_estimate.TaxName, _estimate.TaxRate, _estimate.Tax));
        Assert.Equal((80.5m, 80.5m), (_estimate.Subtotal, _estimate.Total));
    }

    [Fact]
    public async Task A_missing_deleted_or_another_Providers_Estimate_is_not_found_and_saves_nothing()
    {
        _repository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns((Estimate?)null);

        var result = await _handler.HandleAsync(new UpdateEstimateCommand(Guid.NewGuid(), [], 0), CancellationToken.None);

        Assert.Equal(UpdateEstimateStatus.NotFound, result.Status);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task A_version_that_is_not_the_Estimates_is_changed_elsewhere_before_the_status_and_the_items_are_checked()
    {
        _canceled = true;

        var result = await _handler.HandleAsync(new UpdateEstimateCommand(Guid.NewGuid(), [], 5), CancellationToken.None);

        Assert.Equal(UpdateEstimateStatus.ChangedElsewhere, result.Status);
        Assert.Empty(result.Errors);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task An_Estimate_that_is_not_a_Draft_is_not_draft_on_id_before_the_items_are_checked()
    {
        _canceled = true;

        var result = await _handler.HandleAsync(new UpdateEstimateCommand(Guid.NewGuid(), [], 1), CancellationToken.None);

        Assert.Equal(UpdateEstimateStatus.Invalid, result.Status);
        Assert.Equal([new EstimateError(EstimateErrorCodes.NotDraft, "id")], result.Errors);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task A_Draft_whose_Job_has_an_Invoice_is_invoiced_on_id_before_the_items_are_checked()
    {
        _repository.JobHasInvoiceAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns(true);

        var result = await _handler.HandleAsync(new UpdateEstimateCommand(Guid.NewGuid(), [], 0), CancellationToken.None);

        Assert.Equal(UpdateEstimateStatus.Invalid, result.Status);
        Assert.Equal([new EstimateError(EstimateErrorCodes.Invoiced, "id")], result.Errors);
        await _repository.Received(1).JobHasInvoiceAsync(_estimate.JobId, Arg.Any<CancellationToken>());
        Assert.Equal(0, _estimate.Version);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task An_Estimate_that_is_not_a_Draft_stays_not_draft_when_its_Job_has_an_Invoice()
    {
        _canceled = true;
        _repository.JobHasInvoiceAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns(true);

        var result = await _handler.HandleAsync(new UpdateEstimateCommand(Guid.NewGuid(), [], 1), CancellationToken.None);

        Assert.Equal([new EstimateError(EstimateErrorCodes.NotDraft, "id")], result.Errors);
        await _repository.DidNotReceiveWithAnyArgs().JobHasInvoiceAsync(default, default);
    }

    [Fact]
    public async Task No_items_and_too_many_items_are_reported_alone_on_items()
    {
        var none = await _handler.HandleAsync(new UpdateEstimateCommand(Guid.NewGuid(), [], 0), CancellationToken.None);
        var missing = await _handler.HandleAsync(new UpdateEstimateCommand(Guid.NewGuid(), null, 0), CancellationToken.None);
        var tooMany = await _handler.HandleAsync(
            new UpdateEstimateCommand(Guid.NewGuid(), [.. Enumerable.Repeat(Valve, EstimateRules.MaxItems + 1)], 0), CancellationToken.None);

        Assert.Equal([new EstimateError(EstimateErrorCodes.ItemsRequired, "items")], none.Errors);
        Assert.Equal([new EstimateError(EstimateErrorCodes.ItemsRequired, "items")], missing.Errors);
        Assert.Equal([new EstimateError(EstimateErrorCodes.TooManyItems, "items")], tooMany.Errors);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task Every_bad_item_field_is_reported_at_once_and_the_old_items_stay()
    {
        var result = await _handler.HandleAsync(
            new UpdateEstimateCommand(Guid.NewGuid(), [Valve with { Name = " " }, Labor, Valve with { Quantity = 0 }], 0), CancellationToken.None);

        Assert.Equal(UpdateEstimateStatus.Invalid, result.Status);
        Assert.Equal(
            [
                new EstimateError(EstimateItemErrorCodes.NameRequired, "items[0].name"),
                new EstimateError(EstimateItemErrorCodes.QuantityOutOfRange, "items[2].quantity"),
            ],
            result.Errors);
        Assert.Equal(["Old"], _estimate.Items.Select(item => item.Name));
        Assert.Equal(0, _estimate.Version);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task A_Taxable_item_with_a_tax_rate_of_0_is_tax_rate_required_on_items_and_the_old_items_stay()
    {
        _taxRate = 0m;

        var result = await _handler.HandleAsync(new UpdateEstimateCommand(Guid.NewGuid(), [Valve], 0), CancellationToken.None);

        Assert.Equal(UpdateEstimateStatus.Invalid, result.Status);
        Assert.Equal([new EstimateError(EstimateErrorCodes.TaxRateRequired, "items")], result.Errors);
        Assert.Equal(["Old"], _estimate.Items.Select(item => item.Name));
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task Bad_item_fields_are_reported_without_the_tax_check_even_with_a_tax_rate_of_0()
    {
        _taxRate = 0m;

        var result = await _handler.HandleAsync(
            new UpdateEstimateCommand(Guid.NewGuid(), [Valve, Valve with { Quantity = 0 }], 0), CancellationToken.None);

        Assert.Equal([new EstimateError(EstimateItemErrorCodes.QuantityOutOfRange, "items[1].quantity")], result.Errors);
    }

    [Fact]
    public async Task A_save_that_lost_a_race_is_changed_elsewhere_and_is_not_repeated_or_read_back()
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(EstimateSaveResult.ChangedElsewhere);

        var result = await _handler.HandleAsync(new UpdateEstimateCommand(Guid.NewGuid(), [Valve], 0), CancellationToken.None);

        Assert.Equal(UpdateEstimateStatus.ChangedElsewhere, result.Status);
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
        await _reader.DidNotReceiveWithAnyArgs().GetAsync(default, default);
        Assert.Empty(_realtime.ReceivedCalls());
    }

    [Fact]
    public async Task An_Estimate_deleted_right_after_the_save_is_not_found()
    {
        _reader.GetAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns((EstimateDetails?)null);

        var result = await _handler.HandleAsync(new UpdateEstimateCommand(Guid.NewGuid(), [Valve], 0), CancellationToken.None);

        Assert.Equal(UpdateEstimateStatus.NotFound, result.Status);
    }

    [Fact]
    public async Task Without_a_signed_in_Provider_it_throws()
    {
        _currentProvider.ProviderId.Returns((Guid?)null);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _handler.HandleAsync(new UpdateEstimateCommand(Guid.NewGuid(), [Valve], 0), CancellationToken.None));
    }

    // A fresh Provider, Customer, Job and Draft Estimate with the item "Old", at version 0, in the state the test set.
    private Estimate NewEstimate()
    {
        _provider = Provider.Create(_providerId, UtcNow, "America/Chicago");
        if (_taxRate > 0m)
        {
            _provider.UpdateTaxAndTimeZone(TaxSettings.Create("Sales tax", _taxRate), "America/Chicago");
        }

        var customer = Customer.Create(_provider.Id, UtcNow, "Linda Carter", "linda@example.com", ["(555) 234-5678"], [], null, null, null);
        _job = Job.Create(
            _provider.Id,
            customer.Id,
            UtcNow.AddDays(-1),
            _provider.TimeZoneId,
            "12 Main St",
            "Fix kitchen sink",
            [new VisitInput(new DateOnly(2026, 12, 2), new TimeOnly(9, 0), new TimeOnly(10, 0), "Inspect the leak")]);
        // The Estimate is made while the tax rate is 0 too: the old item is not Taxable.
        _estimate = Estimate.Create(
            _provider, _job, customer, UtcNow, [new EstimateLineItemInput("Old", 1m, CatalogItemType.Service, TaxStatus.NotTaxable, 1)]);

        if (_canceled)
        {
            // Canceled is version 1.
            _job.Cancel(new DateOnly(2026, 12, 1));
        }

        return _estimate;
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
        new DocumentCompany(null, null, [], null),
        null,
        null,
        null,
        null,
        null,
        false);
}