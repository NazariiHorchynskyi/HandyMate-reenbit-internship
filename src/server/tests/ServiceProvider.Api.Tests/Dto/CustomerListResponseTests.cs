using ServiceProvider.Api.Dto;
using ServiceProvider.Application.Customers.ListCustomers;

namespace ServiceProvider.Api.Tests.Dto;

public sealed class CustomerListResponseTests
{
    [Fact]
    public void A_row_ToString_shows_the_id_only()
    {
        var id = Guid.NewGuid();
        var row = CustomerListItemResponse.From(new CustomerListItem(id, "Linda Carter", "linda@example.com", ["5552345678"], "12 Main St"));

        Assert.Equal($"CustomerListItemResponse {{ Id = {id} }}", row.ToString());
    }

    [Fact]
    public void From_maps_every_row_field()
    {
        var id = Guid.NewGuid();
        var row = CustomerListItemResponse.From(new CustomerListItem(id, "Zorvan Pellicott", "zorvan@example.com", ["5552345678", "5553456789"], "12 Main St"));

        Assert.Equal(id, row.Id);
        Assert.Equal("Zorvan Pellicott", row.Name);
        Assert.Equal("zorvan@example.com", row.Email);
        Assert.Equal(["5552345678", "5553456789"], row.Phones);
        Assert.Equal("12 Main St", row.FirstAddress);
    }

    [Fact]
    public void The_list_ToString_shows_the_archived_count_and_no_personal_data()
    {
        var id = Guid.NewGuid();
        var list = CustomerListResponse.From(
            new CustomerList([new CustomerListItem(id, "Zorvan Pellicott", "zorvan@example.com", ["5552345678"], "12 Main St")], ArchivedCount: 2));

        var text = list.ToString();

        Assert.Contains("ArchivedCount = 2", text, StringComparison.Ordinal);
        Assert.Equal(id, Assert.Single(list.Items).Id);
        Assert.DoesNotContain("Zorvan", text, StringComparison.Ordinal);
        Assert.DoesNotContain("zorvan@", text, StringComparison.Ordinal);
        Assert.DoesNotContain("5552345678", text, StringComparison.Ordinal);
        Assert.DoesNotContain("Main St", text, StringComparison.Ordinal);
    }
}