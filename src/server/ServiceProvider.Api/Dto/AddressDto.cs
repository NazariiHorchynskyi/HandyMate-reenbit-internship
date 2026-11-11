using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Api.Dto;

/// <summary>A US postal address. Every part is optional on its own; a part with a value must follow its rule.</summary>
/// <param name="Street">Street and house number.</param>
/// <param name="Apartment">Apartment, suite or unit.</param>
/// <param name="City">City or town.</param>
/// <param name="State">Two-letter code of one of the 50 states or DC, e.g. <c>TX</c>.</param>
/// <param name="Zip"><c>12345</c> or <c>12345-6789</c>.</param>
/// <remarks>The whole address (the trimmed parts added together) is at most 100 characters.</remarks>
public sealed record AddressDto(string? Street, string? Apartment, string? City, string? State, string? Zip)
{
    public static AddressDto From(PostalAddress address)
    {
        ArgumentNullException.ThrowIfNull(address);

        return new AddressDto(address.Street, address.Apartment, address.City, address.State, address.Zip);
    }
}