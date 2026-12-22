using NSubstitute;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Estimates.DeleteEstimate;
using ServiceProvider.Application.Realtime;
using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Application.Tests.Estimates.DeleteEstimate;

/// <summary>
/// Deleting a Draft Estimate (Story 4.4, Design Note 4.4-T1, section 2). The checks run in this order: not found, a stale
/// version, not a Draft; then the Estimate is removed and saved once.
/// </summary>
public sealed partial class DeleteEstimateCommandHandlerTests
{
    private static readonly DateTimeOffset UtcNow = new(2026, 12, 2, 5, 0, 0, TimeSpan.Zero);

    private readonly IEstimateRepository _repository = Substitute.For<IEstimateRepository>();
    private readonly IRealtimePublisher _realtime = Substitute.For<IRealtimePublisher>();
    private readonly DeleteEstimateCommandHandler _handler;
    private Estimate _estimate = null!;
    private bool _canceled;

    public DeleteEstimateCommandHandlerTests()
    {
        _repository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns(_ => NewEstimate());
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(EstimateSaveResult.Saved);
        _handler = new DeleteEstimateCommandHandler(_repository, _realtime);
    }

    [Fact]
    public async Task Removes_the_Draft_Estimate_and_saves_once()
    {
        var result = await _handler.HandleAsync(new DeleteEstimateCommand(Guid.NewGuid(), 0), CancellationToken.None);

        Assert.Equal(DeleteEstimateStatus.Deleted, result.Status);
        _repository.Received(1).Remove(_estimate);
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task A_missing_already_deleted_or_another_Providers_Estimate_is_not_found_and_removes_nothing()
    {
        _repository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns((Estimate?)null);

        var result = await _handler.HandleAsync(new DeleteEstimateCommand(Guid.NewGuid(), 0), CancellationToken.None);

        Assert.Equal(DeleteEstimateStatus.NotFound, result.Status);
        _repository.DidNotReceiveWithAnyArgs().Remove(default!);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task A_version_that_is_not_the_Estimates_is_changed_elsewhere_before_the_status_is_checked()
    {
        _canceled = true;

        var result = await _handler.HandleAsync(new DeleteEstimateCommand(Guid.NewGuid(), 0), CancellationToken.None);

        Assert.Equal(DeleteEstimateStatus.ChangedElsewhere, result.Status);
        _repository.DidNotReceiveWithAnyArgs().Remove(default!);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task An_Estimate_that_is_not_a_Draft_is_not_draft_on_id_and_is_not_removed()
    {
        _canceled = true;

        var result = await _handler.HandleAsync(new DeleteEstimateCommand(Guid.NewGuid(), 1), CancellationToken.None);

        Assert.Equal(DeleteEstimateStatus.Invalid, result.Status);
        Assert.Equal([new EstimateError(EstimateErrorCodes.NotDraft, "id")], result.Errors);
        _repository.DidNotReceiveWithAnyArgs().Remove(default!);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task A_Draft_whose_Job_has_an_Invoice_is_invoiced_on_id_and_is_not_removed()
    {
        _repository.JobHasInvoiceAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns(true);

        var result = await _handler.HandleAsync(new DeleteEstimateCommand(Guid.NewGuid(), 0), CancellationToken.None);

        Assert.Equal(DeleteEstimateStatus.Invalid, result.Status);
        Assert.Equal([new EstimateError(EstimateErrorCodes.Invoiced, "id")], result.Errors);
        await _repository.Received(1).JobHasInvoiceAsync(_estimate.JobId, Arg.Any<CancellationToken>());
        _repository.DidNotReceiveWithAnyArgs().Remove(default!);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task An_Estimate_that_is_not_a_Draft_stays_not_draft_when_its_Job_has_an_Invoice()
    {
        _canceled = true;
        _repository.JobHasInvoiceAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns(true);

        var result = await _handler.HandleAsync(new DeleteEstimateCommand(Guid.NewGuid(), 1), CancellationToken.None);

        Assert.Equal([new EstimateError(EstimateErrorCodes.NotDraft, "id")], result.Errors);
        await _repository.DidNotReceiveWithAnyArgs().JobHasInvoiceAsync(default, default);
    }

    [Fact]
    public async Task A_save_that_lost_a_race_is_changed_elsewhere()
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(EstimateSaveResult.ChangedElsewhere);

        var result = await _handler.HandleAsync(new DeleteEstimateCommand(Guid.NewGuid(), 0), CancellationToken.None);

        Assert.Equal(DeleteEstimateStatus.ChangedElsewhere, result.Status);
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task A_lost_save_is_deleted_when_the_Estimate_is_gone_by_then()
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(EstimateSaveResult.ChangedElsewhere);
        _repository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns(_ => NewEstimate(), _ => (Estimate?)null);

        var result = await _handler.HandleAsync(new DeleteEstimateCommand(Guid.NewGuid(), 0), CancellationToken.None);

        Assert.Equal(DeleteEstimateStatus.Deleted, result.Status);
        await _repository.Received(2).FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>());
        Assert.Empty(_realtime.ReceivedCalls());
    }

    [Fact]
    public async Task A_lost_save_is_changed_elsewhere_when_the_Estimate_is_still_there()
    {
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(EstimateSaveResult.ChangedElsewhere);

        var result = await _handler.HandleAsync(new DeleteEstimateCommand(Guid.NewGuid(), 0), CancellationToken.None);

        Assert.Equal(DeleteEstimateStatus.ChangedElsewhere, result.Status);
        await _repository.Received(2).FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>());
        Assert.Empty(_realtime.ReceivedCalls());
    }

    // A fresh Draft Estimate at version 0, or a Canceled one at version 1, as the repository reads it.
    private Estimate NewEstimate()
    {
        var provider = Provider.Create(Guid.NewGuid(), UtcNow, "America/Chicago");
        var customer = Customer.Create(provider.Id, UtcNow, "Linda Carter", "linda@example.com", ["(555) 234-5678"], [], null, null, null);
        var job = Job.Create(
            provider.Id,
            customer.Id,
            UtcNow.AddDays(-1),
            provider.TimeZoneId,
            "12 Main St",
            "Fix kitchen sink",
            [new VisitInput(new DateOnly(2026, 12, 2), new TimeOnly(9, 0), new TimeOnly(10, 0), "Inspect the leak")]);
        _estimate = Estimate.Create(
            provider, job, customer, UtcNow, [new EstimateLineItemInput("Old", 1m, CatalogItemType.Service, TaxStatus.NotTaxable, 1)]);

        if (_canceled)
        {
            job.Cancel(new DateOnly(2026, 12, 1));
        }

        return _estimate;
    }
}