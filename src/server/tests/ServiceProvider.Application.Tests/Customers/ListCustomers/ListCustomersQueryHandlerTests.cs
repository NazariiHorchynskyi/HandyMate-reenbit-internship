using NSubstitute;

using ServiceProvider.Application.Customers.ListCustomers;

namespace ServiceProvider.Application.Tests.Customers.ListCustomers;

public sealed class ListCustomersQueryHandlerTests
{
    private readonly ICustomerListReader _reader = Substitute.For<ICustomerListReader>();

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Passes_archived_to_the_reader_and_returns_its_list(bool archived)
    {
        var list = new CustomerList(
            [
                new CustomerListItem(Guid.NewGuid(), "Anna", "anna@example.com", ["5552345678"], "12 Main St"),
                new CustomerListItem(Guid.NewGuid(), "bob", "bob@example.com", [], null),
            ],
            ArchivedCount: 3);
        _reader.ListAsync(archived, Arg.Any<CancellationToken>()).Returns(list);
        var handler = new ListCustomersQueryHandler(_reader);

        Assert.Same(list, await handler.HandleAsync(new ListCustomersQuery(archived), CancellationToken.None));
        await _reader.Received(1).ListAsync(archived, Arg.Any<CancellationToken>());
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Returns_an_empty_list_when_the_reader_finds_no_Customers(bool archived)
    {
        _reader.ListAsync(archived, Arg.Any<CancellationToken>()).Returns(new CustomerList([], 0));
        var handler = new ListCustomersQueryHandler(_reader);

        var list = await handler.HandleAsync(new ListCustomersQuery(archived), CancellationToken.None);

        Assert.NotNull(list);
        Assert.Empty(list.Items);
        Assert.Equal(0, list.ArchivedCount);
    }

    [Fact]
    public void The_row_ToString_shows_the_id_only()
    {
        var id = Guid.NewGuid();
        var row = new CustomerListItem(id, "Linda Carter", "linda@example.com", ["5552345678"], "12 Main St");

        Assert.Equal($"CustomerListItem {{ Id = {id} }}", row.ToString());
    }
}