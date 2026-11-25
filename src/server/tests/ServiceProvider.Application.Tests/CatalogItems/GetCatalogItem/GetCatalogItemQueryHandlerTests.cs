using NSubstitute;

using ServiceProvider.Application.CatalogItems;
using ServiceProvider.Application.CatalogItems.GetCatalogItem;
using ServiceProvider.Domain.CatalogItems;

namespace ServiceProvider.Application.Tests.CatalogItems.GetCatalogItem;

public sealed class GetCatalogItemQueryHandlerTests
{
    private readonly ICatalogItemRepository _repository = Substitute.For<ICatalogItemRepository>();
    private readonly GetCatalogItemQueryHandler _handler;

    public GetCatalogItemQueryHandlerTests() => _handler = new GetCatalogItemQueryHandler(_repository);

    [Fact]
    public async Task Returns_the_item_the_repository_finds()
    {
        var item = new CatalogItemDetails(Guid.NewGuid(), "AC repair", 150m, CatalogItemType.Service, TaxStatus.Taxable, 2);
        _repository.GetAsync(item.Id, Arg.Any<CancellationToken>()).Returns(item);

        Assert.Same(item, await _handler.HandleAsync(new GetCatalogItemQuery(item.Id), CancellationToken.None));
    }

    [Fact]
    public async Task A_missing_or_another_Providers_id_is_null()
    {
        _repository.GetAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns((CatalogItemDetails?)null);

        Assert.Null(await _handler.HandleAsync(new GetCatalogItemQuery(Guid.NewGuid()), CancellationToken.None));
    }
}