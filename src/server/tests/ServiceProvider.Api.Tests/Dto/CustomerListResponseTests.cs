using ServiceProvider.Api.Dto;
using ServiceProvider.Application.Customers.ListCustomers;

namespace ServiceProvider.Api.Tests.Dto;

public sealed class CustomerListResponseTests
{
    [Fact]
    public void A_row_ToString_shows_the_id_only()
    {
        var id = Guid.NewGuid();
        var row = CustomerListItemResponse.From(new CustomerListItem(id, "Linda Carter", ["5552345678"], "12 Main St"));

        Assert.Equal($"CustomerListItemResponse {{ Id = {id} }}", row.ToString());
    }
}