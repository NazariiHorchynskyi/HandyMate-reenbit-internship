using System.Text.Json.Serialization;

using ServiceProvider.Application.CatalogItems;
using ServiceProvider.Domain.CatalogItems;

namespace ServiceProvider.Api.Dto;

/// <summary>An item of My Items, as every catalog item endpoint returns it.</summary>
/// <param name="Id">The item id.</param>
/// <param name="Name">The Item name, trimmed.</param>
/// <param name="UnitPrice">The Unit price in USD. The client formats it, e.g. <c>$1,234.50</c>.</param>
/// <param name="Type"><c>Service</c> or <c>Material</c>.</param>
/// <param name="TaxStatus"><c>Taxable</c> or <c>NotTaxable</c>.</param>
/// <param name="Version">The edit-conflict version: 0 for a new item, raised by 1 on every edit; send it back with <c>PUT</c>.</param>
public sealed record CatalogItemResponse(
    Guid Id,
    string Name,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] decimal UnitPrice,
    [property: JsonConverter(typeof(JsonStringEnumConverter<CatalogItemType>))] CatalogItemType Type,
    [property: JsonConverter(typeof(JsonStringEnumConverter<TaxStatus>))] TaxStatus TaxStatus,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] int Version)
{
    public static CatalogItemResponse From(CatalogItemDetails item)
    {
        ArgumentNullException.ThrowIfNull(item);

        return new CatalogItemResponse(item.Id, item.Name, item.UnitPrice, item.Type, item.TaxStatus, item.Version);
    }
}