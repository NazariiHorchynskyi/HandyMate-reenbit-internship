namespace ServiceProvider.Domain.Providers;

/// <summary>
/// A US postal address of the Company profile. Every part is optional on its own and any subset can be saved;
/// a part with a value always follows its rule (<see cref="CompanyProfileRules"/>). No "address incomplete" rule.
/// </summary>
public sealed record PostalAddress
{
    /// <summary>An address with every part empty.</summary>
    public static readonly PostalAddress Empty = new();

    // Used by EF Core to materialize the columns; application code uses Create.
    private PostalAddress()
    {
    }

    public string? Street { get; private init; }

    public string? Apartment { get; private init; }

    public string? City { get; private init; }

    /// <summary>The two-letter code of one of the 50 states or DC, e.g. <c>TX</c>.</summary>
    public string? State { get; private init; }

    /// <summary><c>12345</c> or <c>12345-6789</c>.</summary>
    public string? Zip { get; private init; }

    /// <summary>Whether every part is empty; the API then returns no address.</summary>
    public bool IsEmpty => Street is null && Apartment is null && City is null && State is null && Zip is null;

    /// <summary>
    /// Trims every part (empty becomes null) and checks the parts that have a value: the whole address up to
    /// <see cref="CompanyProfileRules.AddressMaxLength"/> characters, a valid state and ZIP.
    /// </summary>
    /// <exception cref="ArgumentException">A part breaks its rule.</exception>
    public static PostalAddress Create(string? street, string? apartment, string? city, string? state, string? zip)
    {
        var address = new PostalAddress
        {
            Street = CompanyProfileRules.Clean(street),
            Apartment = CompanyProfileRules.Clean(apartment),
            City = CompanyProfileRules.Clean(city),
            State = CompanyProfileRules.Clean(state),
            Zip = CompanyProfileRules.Clean(zip),
        };

        if (CompanyProfileRules.AddressLength(address.Street, address.Apartment, address.City, address.State, address.Zip)
            > CompanyProfileRules.AddressMaxLength)
        {
            throw new ArgumentException(
                $"The whole address must be at most {CompanyProfileRules.AddressMaxLength} characters.", nameof(street));
        }

        if (address.State is { } cleanState && !CompanyProfileRules.IsValidState(cleanState))
        {
            throw new ArgumentException("State must be the two-letter code of a US state or DC.", nameof(state));
        }

        if (address.Zip is { } cleanZip && !CompanyProfileRules.IsValidZip(cleanZip))
        {
            throw new ArgumentException("ZIP must be 12345 or 12345-6789.", nameof(zip));
        }

        return address;
    }
}