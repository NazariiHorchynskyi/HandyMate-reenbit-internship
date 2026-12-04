using System.Text.Json.Serialization;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Domain.CatalogItems;

namespace ServiceProvider.Api.Dto;

/// <summary>One Line item of an Estimate.</summary>
/// <param name="Id">The Line item id. It is new after every edit of the Estimate: do not keep it between saves.</param>
/// <param name="Name">The item name, trimmed.</param>
/// <param name="UnitPrice">The Unit price in USD with 2 decimal places. The client formats it.</param>
/// <param name="Type"><c>Service</c> or <c>Material</c>.</param>
/// <param name="Taxable"><c>true</c> for a taxable item.</param>
/// <param name="Quantity">A whole number above 0.</param>
public sealed record EstimateItemResponse(
    Guid Id,
    string Name,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] decimal UnitPrice,
    [property: JsonConverter(typeof(JsonStringEnumConverter<CatalogItemType>))] CatalogItemType Type,
    bool Taxable,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] int Quantity)
{
    public static EstimateItemResponse From(EstimateItemDetails item)
    {
        ArgumentNullException.ThrowIfNull(item);

        return new EstimateItemResponse(item.Id, item.Name, item.UnitPrice, item.Type, item.Taxable, item.Quantity);
    }
}