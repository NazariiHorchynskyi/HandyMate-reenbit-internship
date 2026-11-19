using NSubstitute;

using ServiceProvider.Application.CatalogItems;
using ServiceProvider.Application.CatalogItems.DeleteCatalogItem;

namespace ServiceProvider.Application.Tests.CatalogItems.DeleteCatalogItem;

public sealed class DeleteCatalogItemCommandHandlerTests
{
    private readonly ICatalogItemRepository _repository = Substitute.For<ICatalogItemRepository>();
    private readonly DeleteCatalogItemCommandHandler _handler;

    public DeleteCatalogItemCommandHandlerTests() => _handler = new DeleteCatalogItemCommandHandler(_repository);

    [Fact]
    public async Task Deletes_the_item_through_the_repository_without_loading_it()
    {
        var id = Guid.NewGuid();
        _repository.DeleteAsync(id, Arg.Any<CancellationToken>()).Returns(true);

        Assert.True(await _handler.HandleAsync(new DeleteCatalogItemCommand(id), CancellationToken.None));
        await _repository.Received(1).DeleteAsync(id, Arg.Any<CancellationToken>());
        await _repository.DidNotReceiveWithAnyArgs().FindAsync(default, default);
    }

    [Fact]
    public async Task A_missing_already_deleted_or_another_Providers_id_is_not_found()
    {
        _repository.DeleteAsync(Arg.Any<Guid>(), Arg.Any<CancellationToken>()).Returns(false);

        Assert.False(await _handler.HandleAsync(new DeleteCatalogItemCommand(Guid.NewGuid()), CancellationToken.None));
    }
}