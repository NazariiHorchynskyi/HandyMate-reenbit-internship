using ServiceProvider.Api.Dto;
using ServiceProvider.Application.Invoices.ListInvoices;
using ServiceProvider.Domain.Invoices;

namespace ServiceProvider.Api.Tests.Dto;

public sealed class InvoiceListResponseTests
{
    [Fact]
    public void A_row_ToString_shows_the_id_only()
    {
        var id = Guid.NewGuid();
        var row = InvoiceListItemResponse.From(Item(id, "12 Main St"));

        Assert.Equal($"InvoiceListItemResponse {{ Id = {id} }}", row.ToString());
    }

    [Fact]
    public void From_maps_every_row_field_and_keeps_a_missing_address_null()
    {
        var id = Guid.NewGuid();
        var jobId = Guid.NewGuid();
        var row = InvoiceListItemResponse.From(
            new InvoiceListItem(id, "I-0007", InvoiceStatus.Paid, new DateOnly(2026, 12, 7), 178.49m, jobId, "Fix kitchen sink", "Zorvan Pellicott", null));

        Assert.Equal(
            (id, "I-0007", InvoiceStatus.Paid, new DateOnly(2026, 12, 7), 178.49m, jobId, "Fix kitchen sink", "Zorvan Pellicott", null),
            (row.Id, row.Number, row.Status, row.CreatedOn, row.Total, row.JobId, row.JobTitle, row.CustomerName, row.Address));
    }

    private static InvoiceListItem Item(Guid id, string? address) =>
        new(id, "I-0001", InvoiceStatus.Pending, new DateOnly(2026, 12, 7), 5m, Guid.NewGuid(), "Fix kitchen sink", "Zorvan Pellicott", address);
}