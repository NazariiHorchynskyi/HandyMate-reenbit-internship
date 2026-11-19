using System.Text.Json.Serialization;

using ServiceProvider.Domain.CatalogItems;

namespace ServiceProvider.Api.Dto;

/// <summary>Body of <c>PUT /api/catalog-items/{id}</c>: the whole item, with the rules of the create body.</summary>
/// <param name="Name">Required; see <see cref="CreateCatalogItemRequest"/>.</param>
/// <param name="UnitPrice">Required.</param>
/// <param name="Type">Required.</param>
/// <param name="TaxStatus">Required.</param>
/// <param name="Version">The <c>version</c> of the item as last read; an older one returns <c>409 resource.changed_elsewhere</c>.</param>
public sealed record UpdateCatalogItemRequest(
    string? Name,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] decimal? UnitPrice,
    [property: JsonConverter(typeof(JsonStringEnumConverter<CatalogItemType>))] CatalogItemType? Type,
    [property: JsonConverter(typeof(JsonStringEnumConverter<TaxStatus>))] TaxStatus? TaxStatus,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] int Version);