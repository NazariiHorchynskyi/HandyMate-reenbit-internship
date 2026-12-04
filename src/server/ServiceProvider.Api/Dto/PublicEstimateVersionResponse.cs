using System.Text.Json.Serialization;

namespace ServiceProvider.Api.Dto;

/// <summary>The number the Customer's page polls to see that the Estimate changed.</summary>
/// <param name="Version">The Estimate's edit version, as in <see cref="PublicEstimateResponse.Version"/>.</param>
public sealed record PublicEstimateVersionResponse([property: JsonNumberHandling(JsonNumberHandling.Strict)] int Version);