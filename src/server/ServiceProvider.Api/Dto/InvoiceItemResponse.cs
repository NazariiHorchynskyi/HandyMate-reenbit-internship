using System.Text.Json.Serialization;

using ServiceProvider.Application.Invoices;
using ServiceProvider.Domain.CatalogItems;

namespace ServiceProvider.Api.Dto;

/// <summary>One Line item of an Invoice, copied from the approved Estimate.</summary>
/// <param name="Id">The Line item id.</param>
/// <param name="Name">The item name.</param>
/// <param name="UnitPrice">The Unit price in USD with 2 decimal places. The client formats it.</param>
/// <param name="Type"><c>Service</c> or <c>Material</c>.</param>
/// <param name="Taxable"><c>true</c> for a taxable item.</param>
/// <param name="Quantity">A whole number above 0.</param>
public sealed record InvoiceItemResponse(
    Guid Id,
    string Name,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] decimal UnitPrice,
    [property: JsonConverter(typeof(JsonStringEnumConverter<CatalogItemType>))] CatalogItemType Type,
    bool Taxable,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] int Quantity)
{
    public static InvoiceItemResponse From(InvoiceItemDetails item)
    {
        ArgumentNullException.ThrowIfNull(item);

        return new InvoiceItemResponse(item.Id, item.Name, item.UnitPrice, item.Type, item.Taxable, item.Quantity);
    }
}