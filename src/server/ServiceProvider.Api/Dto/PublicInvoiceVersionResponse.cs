using System.Text.Json.Serialization;

namespace ServiceProvider.Api.Dto;

/// <summary>The number the Customer's page polls to see that the Invoice changed.</summary>
/// <param name="Version">The Invoice's edit version, as in <see cref="PublicInvoiceResponse.Version"/>.</param>
public sealed record PublicInvoiceVersionResponse([property: JsonNumberHandling(JsonNumberHandling.Strict)] int Version);