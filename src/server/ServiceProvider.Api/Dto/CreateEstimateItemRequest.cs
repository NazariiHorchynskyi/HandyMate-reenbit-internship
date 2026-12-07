using System.Text.Json.Serialization;

using ServiceProvider.Domain.CatalogItems;

namespace ServiceProvider.Api.Dto;

/// <summary>One Line item of a new Estimate. Every field is required.</summary>
/// <param name="Name">The item name; trimmed, one line, up to 100 characters, any other characters allowed (the My Items rule).</param>
/// <param name="UnitPrice">The Unit price in USD as a JSON number, from 0 to 999999.99 with up to 2 decimal places (the My Items rule).</param>
/// <param name="Type"><c>Service</c> or <c>Material</c>. Any other string makes the whole body unreadable (<c>validation.failed</c> without field errors).</param>
/// <param name="Taxable"><c>true</c> for a taxable item. Tax itself comes with a later story.</param>
/// <param name="Quantity">A whole number above 0, as a JSON number.</param>
/// <remarks>Nullable on purpose: a missing value is a field error from the handler, not a generic <c>validation.failed</c> from model binding.</remarks>
public sealed record CreateEstimateItemRequest(
    string? Name,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] decimal? UnitPrice,
    [property: JsonConverter(typeof(JsonStringEnumConverter<CatalogItemType>))] CatalogItemType? Type,
    bool? Taxable,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] int? Quantity);