using NSubstitute;

using ServiceProvider.Application.CatalogItems;
using ServiceProvider.Application.CatalogItems.CreateCatalogItem;
using ServiceProvider.Application.Providers;
using ServiceProvider.Domain.CatalogItems;

namespace ServiceProvider.Application.Tests.CatalogItems.CreateCatalogItem;

public sealed class CreateCatalogItemCommandHandlerTests
{
    private static readonly DateTimeOffset UtcNow = new(2026, 11, 19, 12, 0, 0, TimeSpan.Zero);
    private static readonly Guid ProviderId = Guid.NewGuid();

    private readonly ICatalogItemRepository _repository = Substitute.For<ICatalogItemRepository>();
    private readonly ICurrentProvider _currentProvider = Substitute.For<ICurrentProvider>();
    private readonly CreateCatalogItemCommandHandler _handler;

    public CreateCatalogItemCommandHandlerTests()
    {
        _currentProvider.ProviderId.Returns(ProviderId);
        _repository.SaveChangesAsync(Arg.Any<CancellationToken>()).Returns(true);
        _handler = new CreateCatalogItemCommandHandler(_repository, _currentProvider, new FixedTimeProvider(UtcNow));
    }

    [Fact]
    public async Task Saves_a_new_item_of_the_signed_in_Provider_and_returns_it_with_version_0()
    {
        CatalogItem? added = null;
        _repository.When(repository => repository.Add(Arg.Any<CatalogItem>())).Do(call => added = call.Arg<CatalogItem>());

        var result = await _handler.HandleAsync(
            new CreateCatalogItemCommand(new CatalogItemInput("  AC repair ", 150.5m, CatalogItemType.Service, TaxStatus.Taxable)),
            CancellationToken.None);

        Assert.Equal(CatalogItemChangeStatus.Saved, result.Status);
        Assert.NotNull(added);
        Assert.Equal(ProviderId, added.ProviderId);
        Assert.Equal(UtcNow, added.CreatedAt);
        await _repository.Received(1).SaveChangesAsync(Arg.Any<CancellationToken>());
        Assert.Equal(new CatalogItemDetails(added.Id, "AC repair", 150.5m, CatalogItemType.Service, TaxStatus.Taxable, 0), result.Item);
    }

    [Fact]
    public async Task Invalid_input_returns_every_error_and_adds_nothing()
    {
        var result = await _handler.HandleAsync(
            new CreateCatalogItemCommand(new CatalogItemInput(" ", -1m, null, TaxStatus.Taxable)),
            CancellationToken.None);

        Assert.Equal(CatalogItemChangeStatus.Invalid, result.Status);
        Assert.Equal(
            [
                new CatalogItemError(CatalogItemErrorCodes.NameRequired, "name"),
                new CatalogItemError(CatalogItemErrorCodes.PriceOutOfRange, "unitPrice"),
                new CatalogItemError(CatalogItemErrorCodes.TypeRequired, "type"),
            ],
            result.Errors);
        _repository.DidNotReceiveWithAnyArgs().Add(default!);
        await _repository.DidNotReceiveWithAnyArgs().SaveChangesAsync(default);
    }
}