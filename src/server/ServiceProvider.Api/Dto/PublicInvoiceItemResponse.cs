using System.Text.Json.Serialization;

using ServiceProvider.Application.Invoices.PublicInvoices;
using ServiceProvider.Domain.CatalogItems;

namespace ServiceProvider.Api.Dto;

/// <summary>One Line item as the Customer sees it.</summary>
/// <param name="Name">The item name.</param>
/// <param name="UnitPrice">The Unit price in USD with 2 decimal places. The client formats it.</param>
/// <param name="Type"><c>Service</c> or <c>Material</c>.</param>
/// <param name="Taxable"><c>true</c> for a taxable item.</param>
/// <param name="Quantity">A whole number above 0.</param>
public sealed record PublicInvoiceItemResponse(
    string Name,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] decimal UnitPrice,
    [property: JsonConverter(typeof(JsonStringEnumConverter<CatalogItemType>))] CatalogItemType Type,
    bool Taxable,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] int Quantity)
{
    public static PublicInvoiceItemResponse From(PublicInvoiceItem item)
    {
        ArgumentNullException.ThrowIfNull(item);

        return new PublicInvoiceItemResponse(item.Name, item.UnitPrice, item.Type, item.Taxable, item.Quantity);
    }
}