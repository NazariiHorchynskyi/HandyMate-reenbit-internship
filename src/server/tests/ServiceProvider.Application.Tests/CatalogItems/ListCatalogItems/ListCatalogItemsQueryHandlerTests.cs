using NSubstitute;

using ServiceProvider.Application.CatalogItems;
using ServiceProvider.Application.CatalogItems.ListCatalogItems;
using ServiceProvider.Domain.CatalogItems;

namespace ServiceProvider.Application.Tests.CatalogItems.ListCatalogItems;

public sealed class ListCatalogItemsQueryHandlerTests
{
    [Fact]
    public async Task Returns_every_item_the_repository_lists()
    {
        IReadOnlyList<CatalogItemDetails> items =
        [
            new(Guid.NewGuid(), "#2 filter", 12.5m, CatalogItemType.Material, TaxStatus.Taxable, 0),
            new(Guid.NewGuid(), "AC repair", 150m, CatalogItemType.Service, TaxStatus.NotTaxable, 3),
        ];
        var repository = Substitute.For<ICatalogItemRepository>();
        repository.ListAsync(Arg.Any<CancellationToken>()).Returns(items);

        var result = await new ListCatalogItemsQueryHandler(repository).HandleAsync(new ListCatalogItemsQuery(), CancellationToken.None);

        Assert.Equal(items, result);
    }
}