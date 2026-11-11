using System.Text.Json.Serialization;

namespace ServiceProvider.Api.Dto;

/// <summary>Body of <c>PUT /api/providers/{id}</c>: the whole Company profile; a field that is left out is cleared.</summary>
/// <param name="BusinessName">The business or brand name, up to 30 characters; optional.</param>
/// <param name="Phones">1 to 5 phone numbers, 10-digit US numbers in any common format, in the order to save.</param>
/// <param name="Address">The address; null or all parts empty means no address.</param>
/// <param name="Version">The <c>version</c> of the profile as last read; an older one returns <c>409 resource.changed_elsewhere</c>.</param>
/// <remarks>
/// Nullable on purpose: missing phones are a field error (<c>profile.phones_required</c>) from the handler, not a
/// generic <c>validation.failed</c> from model binding.
/// </remarks>
public sealed record UpdateProfileRequest(
    string? BusinessName,
    IReadOnlyList<string?>? Phones,
    AddressDto? Address,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] int Version);