using NSubstitute;

using ServiceProvider.Application.Customers.GetCustomer;
using ServiceProvider.Domain.Customers;

namespace ServiceProvider.Application.Tests.Customers.GetCustomer;

public sealed class GetCustomerQueryHandlerTests
{
    private readonly ICustomerReader _reader = Substitute.For<ICustomerReader>();

    [Fact]
    public async Task Returns_the_card_the_reader_finds_and_null_for_a_missing_or_another_Providers_id()
    {
        var card = new CustomerDetails(
            Guid.NewGuid(), "Linda", "l@example.com", ["5552345678"], [], null, null, "Notes", 2, null, CanBeDeleted: true);
        _reader.FindAsync(card.Id, Arg.Any<CancellationToken>()).Returns(card);
        var handler = new GetCustomerQueryHandler(_reader);

        Assert.Same(card, await handler.HandleAsync(new GetCustomerQuery(card.Id), CancellationToken.None));
        Assert.Null(await handler.HandleAsync(new GetCustomerQuery(Guid.NewGuid()), CancellationToken.None));
    }

    [Fact]
    public void The_card_ToString_shows_the_id_and_the_version_only()
    {
        var id = Guid.NewGuid();
        var card = new CustomerDetails(
            id,
            "Linda Carter",
            "linda@example.com",
            ["5552345678"],
            [new CustomerAddressDetails("12 Main St", CustomerAddressLabel.Home, null)],
            "Mike",
            "5553456789",
            "Gate code 1234",
            3,
            null,
            CanBeDeleted: true);

        Assert.Equal($"CustomerDetails {{ Id = {id}, Version = 3 }}", card.ToString());
    }
}