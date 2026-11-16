using System.Text.Json.Serialization;

namespace ServiceProvider.Api.Dto;

/// <summary>Body of <c>PUT /api/customers/{id}</c>: the whole Customer card, with the rules of the create body; an optional field left out is cleared, and the lists are replaced as sent.</summary>
/// <param name="Name">Required; see <see cref="CreateCustomerRequest"/>.</param>
/// <param name="Email">Required.</param>
/// <param name="Phones">0 to 3, in the order to save.</param>
/// <param name="Addresses">0 to 3, in the order to save.</param>
/// <param name="OnSiteContactName">Optional.</param>
/// <param name="OnSiteContactPhone">Optional.</param>
/// <param name="PrivateNotes">Optional, up to 1,000 characters.</param>
/// <param name="Version">The <c>version</c> of the card as last read; an older one returns <c>409 resource.changed_elsewhere</c>.</param>
public sealed record UpdateCustomerRequest(
    string? Name,
    string? Email,
    IReadOnlyList<string?>? Phones,
    IReadOnlyList<CustomerAddressRequest?>? Addresses,
    string? OnSiteContactName,
    string? OnSiteContactPhone,
    string? PrivateNotes,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] int Version);