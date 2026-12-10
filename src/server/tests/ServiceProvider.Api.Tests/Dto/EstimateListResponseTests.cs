using ServiceProvider.Api.Dto;
using ServiceProvider.Application.Estimates.ListEstimates;
using ServiceProvider.Domain.Estimates;

namespace ServiceProvider.Api.Tests.Dto;

public sealed class EstimateListResponseTests
{
    [Fact]
    public void A_row_ToString_shows_the_id_only()
    {
        var id = Guid.NewGuid();
        var row = EstimateListItemResponse.From(Item(id, "12 Main St"));

        Assert.Equal($"EstimateListItemResponse {{ Id = {id} }}", row.ToString());
    }

    [Fact]
    public void From_maps_every_row_field_and_keeps_a_missing_address_null()
    {
        var id = Guid.NewGuid();
        var jobId = Guid.NewGuid();
        var row = EstimateListItemResponse.From(
            new EstimateListItem(id, "E-0007", EstimateStatus.Approved, new DateOnly(2026, 12, 7), 178.49m, jobId, "Fix kitchen sink", "Zorvan Pellicott", null));

        Assert.Equal(
            (id, "E-0007", EstimateStatus.Approved, new DateOnly(2026, 12, 7), 178.49m, jobId, "Fix kitchen sink", "Zorvan Pellicott", null),
            (row.Id, row.Number, row.Status, row.CreatedOn, row.Total, row.JobId, row.JobTitle, row.CustomerName, row.Address));
    }

    [Fact]
    public void The_list_ToString_has_no_personal_data()
    {
        var id = Guid.NewGuid();
        var list = EstimateListResponse.From([Item(id, "12 Main St")]);

        Assert.Equal(id, Assert.Single(list.Items).Id);
        Assert.DoesNotContain("Zorvan", list.ToString(), StringComparison.Ordinal);
    }

    private static EstimateListItem Item(Guid id, string? address) =>
        new(id, "E-0001", EstimateStatus.Draft, new DateOnly(2026, 12, 7), 5m, Guid.NewGuid(), "Fix kitchen sink", "Zorvan Pellicott", address);
}