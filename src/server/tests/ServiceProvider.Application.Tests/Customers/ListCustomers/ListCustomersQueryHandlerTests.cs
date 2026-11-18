using NSubstitute;

using ServiceProvider.Application.Customers.ListCustomers;

namespace ServiceProvider.Application.Tests.Customers.ListCustomers;

public sealed class ListCustomersQueryHandlerTests
{
    private readonly ICustomerListReader _reader = Substitute.For<ICustomerListReader>();

    [Fact]
    public async Task Returns_the_rows_the_reader_gives()
    {
        IReadOnlyList<CustomerListItem> rows =
        [
            new CustomerListItem(Guid.NewGuid(), "Anna", ["5552345678"], "12 Main St"),
            new CustomerListItem(Guid.NewGuid(), "bob", [], null),
        ];
        _reader.ListAsync(Arg.Any<CancellationToken>()).Returns(rows);
        var handler = new ListCustomersQueryHandler(_reader);

        Assert.Same(rows, await handler.HandleAsync(new ListCustomersQuery(), CancellationToken.None));
    }

    [Fact]
    public async Task Returns_an_empty_list_when_the_reader_finds_no_Customers()
    {
        _reader.ListAsync(Arg.Any<CancellationToken>()).Returns([]);
        var handler = new ListCustomersQueryHandler(_reader);

        Assert.Empty(await handler.HandleAsync(new ListCustomersQuery(), CancellationToken.None));
    }

    [Fact]
    public void The_row_ToString_shows_the_id_only()
    {
        var id = Guid.NewGuid();
        var row = new CustomerListItem(id, "Linda Carter", ["5552345678"], "12 Main St");

        Assert.Equal($"CustomerListItem {{ Id = {id} }}", row.ToString());
    }
}