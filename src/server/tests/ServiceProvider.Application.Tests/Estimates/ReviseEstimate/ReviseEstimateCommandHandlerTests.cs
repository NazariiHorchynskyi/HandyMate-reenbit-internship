using NSubstitute;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Estimates.ReviseEstimate;
using ServiceProvider.Application.Providers;
using ServiceProvider.Application.Realtime;
using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Application.Tests.Estimates.ReviseEstimate;

/// <summary>
/// Revising a Not approved Estimate (Story 4.11, Design Note 4.11-T1, section 2). The checks run in this order: not found, a
/// stale version, not Not approved, no items, too many items, every item field, then the tax rate; the clock is read once.
/// Each repository read gives a fresh Estimate, as a real one does after a failed save forgot what it tracked.
/// </summary>
public sealed partial class ReviseEstimateCommandHandlerTests
{
    private const string Chicago = "America/Chicago";
    private static readonly DateTimeOffset UtcNow = new(2026, 12, 4, 5, 0, 0, TimeSpan.Zero);
    private static readonly EstimateItemInput Valve = new("Valve", 45m, CatalogItemType.Material, true, 2);
    private static readonly EstimateItemInput Labor = new("Labor", 80.5m, CatalogItemType.Service, false, 1);

    private readonly IEstimateRepository _repository = Substitute.For<IEstimateRepository>();
    private readonly IProviderRepository _providerRepository = Substitute.For<IProviderRepository>();
    private readonly IEstimateReader _reader = Substitute.For<IEstimateReader>();
    private readonly ICurrentProvider _currentProvider = Substitute.For<ICurrentProvider>();
    private readonly CountingTimeProvider _clock = new(UtcNow);
    private readonly IRealtimePublisher _realtime = Substitute.For<IRealtimePublisher>();
    private readonly ReviseEstimateCommandHandler _handler;
    private readonly Guid _providerId = Guid.NewGuid();
    private Estimate _estimate = null!;
    private Provider _provider = null!;
    private Job _job = null!;
    private decimal _taxRate = 8.875m;
    private EstimateStatus _status = EstimateStatus.NotApproved;

    public ReviseEstimateCommandHandlerTests()
    {
        _currentProvider.ProviderId.Returns(_providerId);
        _providerRepository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns(_ => _provider);
        _repository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns(_ => NewEstimate());
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(EstimateSaveResult.Saved);
        _reader.GetAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns(call => Details(call.Arg<Guid>()));
        _reader.GetAsync(Arg.Any<Guid>(), Arg.Any<DateTimeOffset>(), Arg.Any<CancellationToken>()).Returns(call => Details(call.Arg<Guid>()));
        _handler = new ReviseEstimateCommandHandler(_repository, _providerRepository, _reader, _currentProvider, _clock, _realtime);
    }

    [Fact]
    public async Task Replaces_the_items_makes_a_Draft_with_a_new_7_days_raises_the_version_saves_once_and_answers_the_Estimate_read_back()
    {
        var result = await _handler.HandleAsync(new ReviseEstimateCommand(Guid.NewGuid(), [Labor, Valve], 1), CancellationToken.None);

        Assert.Equal(ReviseEstimateStatus.Changed, result.Status);
        Assert.Equal(_estimate.Id, result.Estimate!.Id);
        Assert.Equal("Read back", result.Estimate.CustomerName);
        Assert.Equal(["Labor", "Valve"], _estimate.Items.Select(item => item.Name));
        Assert.Equal((EstimateStatus.Draft, 2), (_estimate.Status, _estimate.Version));
        Assert.Null(_estimate.NotApprovedOn);
        Assert.Equal(UtcNow.AddDays(7), _estimate.LinkExpiresAt);
        Assert.Equal(1, _provider.LastEstimateNumber);
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
        _repository.DidNotReceiveWithAnyArgs().Add(default!);
        _repository.DidNotReceiveWithAnyArgs().Remove(default!);
    }

    [Fact]
    public async Task The_clock_is_read_once_and_that_moment_decides_the_link_in_the_read_back()
    {
        await _handler.HandleAsync(new ReviseEstimateCommand(Guid.NewGuid(), [Valve], 1), CancellationToken.None);

        Assert.Equal(1, _clock.Reads);
        await _reader.Received(1).GetAsync(_estimate.Id, UtcNow, Arg.Any<CancellationToken>());
        await _reader.DidNotReceive().GetAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task The_tax_and_the_money_come_from_the_Providers_current_settings()
    {
        _taxRate = 9m;

        await _handler.HandleAsync(new ReviseEstimateCommand(Guid.NewGuid(), [Valve, Labor], 1), CancellationToken.None);

        Assert.Equal(("Sales tax", 9m), (_estimate.TaxName, _estimate.TaxRate));
        Assert.Equal((170.5m, 8.10m, 178.60m), (_estimate.Subtotal, _estimate.Tax, _estimate.Total));
    }

    [Fact]
    public async Task The_same_items_as_stored_are_allowed()
    {
        var result = await _handler.HandleAsync(
            new ReviseEstimateCommand(Guid.NewGuid(), [new EstimateItemInput("Old", 1m, CatalogItemType.Service, false, 1)], 1), CancellationToken.None);

        Assert.Equal(ReviseEstimateStatus.Changed, result.Status);
        Assert.Equal((EstimateStatus.Draft, 2, 1m), (_estimate.Status, _estimate.Version, _estimate.Total));
    }

    [Fact]
    public async Task A_missing_deleted_or_another_Providers_Estimate_is_not_found_and_saves_nothing()
    {
        _repository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns((Estimate?)null);

        var result = await _handler.HandleAsync(new ReviseEstimateCommand(Guid.NewGuid(), [], 1), CancellationToken.None);

        Assert.Equal(ReviseEstimateStatus.NotFound, result.Status);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task A_version_that_is_not_the_Estimates_is_changed_elsewhere_before_the_status_and_the_items_are_checked()
    {
        _status = EstimateStatus.Approved;

        var result = await _handler.HandleAsync(new ReviseEstimateCommand(Guid.NewGuid(), [], 5), CancellationToken.None);

        Assert.Equal(ReviseEstimateStatus.ChangedElsewhere, result.Status);
        Assert.Empty(result.Errors);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Theory]
    [InlineData(EstimateStatus.Draft, 0)]
    [InlineData(EstimateStatus.Approved, 1)]
    [InlineData(EstimateStatus.Canceled, 1)]
    public async Task An_Estimate_that_is_not_NotApproved_is_not_revisable_on_id_before_the_items_are_checked(EstimateStatus status, int version)
    {
        _status = status;

        var result = await _handler.HandleAsync(new ReviseEstimateCommand(Guid.NewGuid(), [], version), CancellationToken.None);

        Assert.Equal(ReviseEstimateStatus.Invalid, result.Status);
        Assert.Equal([new EstimateError(EstimateErrorCodes.NotRevisable, "id")], result.Errors);
        Assert.Equal((status, version), (_estimate.Status, _estimate.Version));
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task A_Not_approved_Estimate_whose_Job_has_an_Invoice_is_invoiced_on_id_before_the_items_are_checked()
    {
        _repository.JobHasInvoiceAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns(true);

        var result = await _handler.HandleAsync(new ReviseEstimateCommand(Guid.NewGuid(), [], 1), CancellationToken.None);

        Assert.Equal(ReviseEstimateStatus.Invalid, result.Status);
        Assert.Equal([new EstimateError(EstimateErrorCodes.Invoiced, "id")], result.Errors);
        await _repository.Received(1).JobHasInvoiceAsync(_estimate.JobId, Arg.Any<CancellationToken>());
        Assert.Equal((EstimateStatus.NotApproved, 1), (_estimate.Status, _estimate.Version));
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task An_Estimate_that_is_not_Not_approved_stays_not_revisable_when_its_Job_has_an_Invoice()
    {
        _status = EstimateStatus.Approved;
        _repository.JobHasInvoiceAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns(true);

        var result = await _handler.HandleAsync(new ReviseEstimateCommand(Guid.NewGuid(), [], 1), CancellationToken.None);

        Assert.Equal([new EstimateError(EstimateErrorCodes.NotRevisable, "id")], result.Errors);
        await _repository.DidNotReceiveWithAnyArgs().JobHasInvoiceAsync(default, default);
    }

    [Fact]
    public async Task No_items_and_too_many_items_are_reported_alone_on_items()
    {
        var none = await _handler.HandleAsync(new ReviseEstimateCommand(Guid.NewGuid(), [], 1), CancellationToken.None);
        var missing = await _handler.HandleAsync(new ReviseEstimateCommand(Guid.NewGuid(), null, 1), CancellationToken.None);
        var tooMany = await _handler.HandleAsync(
            new ReviseEstimateCommand(Guid.NewGuid(), [.. Enumerable.Repeat(Valve, EstimateRules.MaxItems + 1)], 1), CancellationToken.None);

        Assert.Equal([new EstimateError(EstimateErrorCodes.ItemsRequired, "items")], none.Errors);
        Assert.Equal([new EstimateError(EstimateErrorCodes.ItemsRequired, "items")], missing.Errors);
        Assert.Equal([new EstimateError(EstimateErrorCodes.TooManyItems, "items")], tooMany.Errors);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task Every_bad_item_field_is_reported_at_once_and_the_Estimate_stays_NotApproved_with_the_old_items()
    {
        var result = await _handler.HandleAsync(
            new ReviseEstimateCommand(Guid.NewGuid(), [Valve with { Name = " " }, Labor, Valve with { Quantity = 0 }], 1), CancellationToken.None);

        Assert.Equal(ReviseEstimateStatus.Invalid, result.Status);
        Assert.Equal(
            [
                new EstimateError(EstimateItemErrorCodes.NameRequired, "items[0].name"),
                new EstimateError(EstimateItemErrorCodes.QuantityOutOfRange, "items[2].quantity"),
            ],
            result.Errors);
        Assert.Equal(["Old"], _estimate.Items.Select(item => item.Name));
        Assert.Equal((EstimateStatus.NotApproved, 1), (_estimate.Status, _estimate.Version));
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task A_Taxable_item_with_a_tax_rate_of_0_is_tax_rate_required_on_items_and_nothing_changes()
    {
        _taxRate = 0m;

        var result = await _handler.HandleAsync(new ReviseEstimateCommand(Guid.NewGuid(), [Valve], 1), CancellationToken.None);

        Assert.Equal(ReviseEstimateStatus.Invalid, result.Status);
        Assert.Equal([new EstimateError(EstimateErrorCodes.TaxRateRequired, "items")], result.Errors);
        Assert.Equal(["Old"], _estimate.Items.Select(item => item.Name));
        Assert.Equal(EstimateStatus.NotApproved, _estimate.Status);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task A_save_that_lost_a_race_is_changed_elsewhere_and_is_not_repeated_or_read_back()
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(EstimateSaveResult.ChangedElsewhere);

        var result = await _handler.HandleAsync(new ReviseEstimateCommand(Guid.NewGuid(), [Valve], 1), CancellationToken.None);

        Assert.Equal(ReviseEstimateStatus.ChangedElsewhere, result.Status);
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
        await _reader.DidNotReceiveWithAnyArgs().GetAsync(default, default, default);
        await _reader.DidNotReceiveWithAnyArgs().GetAsync(default, default);
        Assert.Empty(_realtime.ReceivedCalls());
    }

    [Fact]
    public async Task An_Estimate_deleted_right_after_the_save_is_not_found()
    {
        _reader.GetAsync(Arg.Any<Guid>(), Arg.Any<DateTimeOffset>(), Arg.Any<CancellationToken>()).Returns((EstimateDetails?)null);
        _reader.GetAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns((EstimateDetails?)null);

        var result = await _handler.HandleAsync(new ReviseEstimateCommand(Guid.NewGuid(), [Valve], 1), CancellationToken.None);

        Assert.Equal(ReviseEstimateStatus.NotFound, result.Status);
    }

    [Fact]
    public async Task Without_a_signed_in_Provider_it_throws()
    {
        _currentProvider.ProviderId.Returns((Guid?)null);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            _handler.HandleAsync(new ReviseEstimateCommand(Guid.NewGuid(), [Valve], 1), CancellationToken.None));
    }

    // A fresh Provider, Customer, Job and Estimate with the item "Old" and a link made two days ago, in the status the test set:
    // NotApproved, Approved and Canceled are version 1, a Draft version 0.
    private Estimate NewEstimate()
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
        // The Estimate is made while the tax rate is 0 too: the old item is not Taxable.
        _estimate = Estimate.Create(
            _provider, _job, customer, created, [new EstimateLineItemInput("Old", 1m, CatalogItemType.Service, TaxStatus.NotTaxable, 1)]);
        _estimate.GenerateLink(created);

        switch (_status)
        {
            case EstimateStatus.NotApproved:
                _estimate.Reject("Can you do $150?", UtcNow.AddDays(-1), Chicago);
                break;
            case EstimateStatus.Approved:
                _estimate.Approve(UtcNow.AddDays(-1), Chicago);
                break;
            case EstimateStatus.Canceled:
                _job.Cancel(new DateOnly(2026, 12, 3));
                break;
            default:
                break;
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
        2,
        [],
        new DocumentCompany(null, null, [], null),
        null,
        null,
        null,
        null,
        null,
        false);

    // Counts the reads of "now", so the handler is shown to read the clock once.
    private sealed class CountingTimeProvider(DateTimeOffset utcNow) : TimeProvider
    {
        public int Reads { get; private set; }

        public override DateTimeOffset GetUtcNow()
        {
            Reads++;
            return utcNow;
        }
    }
}