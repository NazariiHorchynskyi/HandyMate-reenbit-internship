using System.Text.Json.Serialization;

using ServiceProvider.Domain.CatalogItems;

namespace ServiceProvider.Api.Dto;

/// <summary>Body of <c>POST /api/catalog-items</c>: a new item of My Items. Every field is required.</summary>
/// <param name="Name">The Item name; trimmed, one line, up to 100 characters, any other characters allowed; names do not have to be unique.</param>
/// <param name="UnitPrice">The Unit price in USD as a JSON number, from 0 to 999999.99 with up to 2 decimal places.</param>
/// <param name="Type"><c>Service</c> or <c>Material</c>. Any other string makes the whole body unreadable (<c>validation.failed</c> without field errors).</param>
/// <param name="TaxStatus"><c>Taxable</c> or <c>NotTaxable</c>. Any other string makes the whole body unreadable.</param>
/// <remarks>Nullable on purpose: a missing value is a field error from the handler, not a generic <c>validation.failed</c> from model binding.</remarks>
public sealed record CreateCatalogItemRequest(
    string? Name,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] decimal? UnitPrice,
    [property: JsonConverter(typeof(JsonStringEnumConverter<CatalogItemType>))] CatalogItemType? Type,
    [property: JsonConverter(typeof(JsonStringEnumConverter<TaxStatus>))] TaxStatus? TaxStatus);