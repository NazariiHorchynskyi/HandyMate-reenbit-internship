using NSubstitute;

using ServiceProvider.Application.CatalogItems;
using ServiceProvider.Application.CatalogItems.UpdateCatalogItem;
using ServiceProvider.Domain.CatalogItems;

namespace ServiceProvider.Application.Tests.CatalogItems.UpdateCatalogItem;

public sealed class UpdateCatalogItemCommandHandlerTests
{
    private static readonly DateTimeOffset UtcNow = new(2026, 11, 19, 12, 0, 0, TimeSpan.Zero);

    private readonly ICatalogItemRepository _repository = Substitute.For<ICatalogItemRepository>();
    private readonly UpdateCatalogItemCommandHandler _handler;

    public UpdateCatalogItemCommandHandlerTests() => _handler = new UpdateCatalogItemCommandHandler(_repository);

    [Fact]
    public async Task Replaces_every_field_and_returns_the_item_with_the_next_version()
    {
        var item = SavedItem();
        _repository.FindAsync(item.Id, Arg.Any<CancellationToken>()).Returns(item);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(true);
        var input = new CatalogItemInput(" #2 filter ", 0m, CatalogItemType.Material, TaxStatus.NotTaxable);

        var result = await _handler.HandleAsync(new UpdateCatalogItemCommand(item.Id, input, Version: 0), CancellationToken.None);

        Assert.Equal(CatalogItemChangeStatus.Saved, result.Status);
        Assert.Equal(new CatalogItemDetails(item.Id, "#2 filter", 0m, CatalogItemType.Material, TaxStatus.NotTaxable, 1), result.Item);
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Invalid_input_returns_the_errors_without_loading_anything()
    {
        var input = new CatalogItemInput("AC repair", null, CatalogItemType.Service, null);

        var result = await _handler.HandleAsync(new UpdateCatalogItemCommand(Guid.NewGuid(), input, 0), CancellationToken.None);

        Assert.Equal(CatalogItemChangeStatus.Invalid, result.Status);
        Assert.Equal(
            [
                new CatalogItemError(CatalogItemErrorCodes.PriceRequired, "unitPrice"),
                new CatalogItemError(CatalogItemErrorCodes.TaxStatusRequired, "taxStatus"),
            ],
            result.Errors);
        await _repository.DidNotReceiveWithAnyArgs().FindAsync(default, default);
    }

    [Fact]
    public async Task A_missing_or_another_Providers_id_is_not_found()
    {
        _repository.FindAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns((CatalogItem?)null);

        var result = await _handler.HandleAsync(new UpdateCatalogItemCommand(Guid.NewGuid(), ValidInput(), 0), CancellationToken.None);

        Assert.Equal(CatalogItemChangeStatus.NotFound, result.Status);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task An_older_version_is_changed_elsewhere_and_changes_nothing()
    {
        var item = SavedItem();
        item.Update("AC repair", 175m, CatalogItemType.Service, TaxStatus.Taxable); // version 1
        _repository.FindAsync(item.Id, Arg.Any<CancellationToken>()).Returns(item);

        var result = await _handler.HandleAsync(new UpdateCatalogItemCommand(item.Id, ValidInput(), Version: 0), CancellationToken.None);

        Assert.Equal(CatalogItemChangeStatus.ChangedElsewhere, result.Status);
        Assert.Equal(175m, item.UnitPrice);
        Assert.Equal(1, item.Version);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }

    [Fact]
    public async Task A_save_that_loses_the_race_in_the_database_is_changed_elsewhere()
    {
        var item = SavedItem();
        _repository.FindAsync(item.Id, Arg.Any<CancellationToken>()).Returns(item);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(false);

        var result = await _handler.HandleAsync(new UpdateCatalogItemCommand(item.Id, ValidInput(), Version: 0), CancellationToken.None);

        Assert.Equal(CatalogItemChangeStatus.ChangedElsewhere, result.Status);
        Assert.Null(result.Item);
    }

    private static CatalogItemInput ValidInput() => new("Gutter cleaning", 95m, CatalogItemType.Service, TaxStatus.NotTaxable);

    private static CatalogItem SavedItem() =>
        CatalogItem.Create(Guid.NewGuid(), UtcNow, "AC repair", 150m, CatalogItemType.Service, TaxStatus.Taxable);
}