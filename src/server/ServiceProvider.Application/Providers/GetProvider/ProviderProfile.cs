using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Application.Providers.GetProvider;

/// <summary>
/// The Company profile of a Provider, as returned by the read, onboarding, edit, logo and tax endpoints.
/// </summary>
/// <param name="Id">The Provider id.</param>
/// <param name="TimeZoneId">IANA time zone, e.g. "America/Chicago".</param>
/// <param name="TrialStartedAt">When the Trial started (UTC).</param>
/// <param name="BusinessName">The business or brand name; null when not set.</param>
/// <param name="Phones">The phone numbers as 10 digits, in their saved order; empty when none.</param>
/// <param name="Address">The address as one line of text, cleaned up; null when there is none.</param>
/// <param name="Email">The business email, as saved; null when there is none. It never falls back to the sign-in email.</param>
/// <param name="TaxName">The tax name, e.g. "Sales tax"; null when there is no tax (rate 0).</param>
/// <param name="TaxRate">The tax rate in percent without trailing zeros, e.g. 8.875; 0 when there is no tax.</param>
/// <param name="Version">The edit-conflict version; an edit sends it back.</param>
/// <param name="ReadyToSend">Whether Documents can be sent (<see cref="Provider.IsReadyToSend"/>).</param>
/// <param name="LogoUrl">A read-only link to the logo, valid for 15 minutes; null when there is no logo or the link could not be made (the storage is unavailable).</param>
public sealed record ProviderProfile(
    Guid Id,
    string TimeZoneId,
    DateTimeOffset TrialStartedAt,
    string? BusinessName,
    IReadOnlyList<string> Phones,
    string? Address,
    string? Email,
    string? TaxName,
    decimal TaxRate,
    int Version,
    bool ReadyToSend,
    string? LogoUrl = null)
{
    /// <summary>
    /// The profile of a loaded Provider, without the logo link. Private on purpose: <see cref="FromAsync"/> is the only way
    /// in, so no caller can leave the logo link out.
    /// </summary>
    private static ProviderProfile From(Provider provider)
    {
        ArgumentNullException.ThrowIfNull(provider);

        return new ProviderProfile(
            provider.Id,
            provider.TimeZoneId,
            provider.TrialStartedAt,
            provider.BusinessName,
            [.. provider.Phones.Select(phone => phone.Number)],
            provider.Address,
            provider.ProfileEmail,
            provider.TaxSettings.Name,

            // A rate read from the decimal(6,3) column comes with 3 decimal places (8.500): the profile shows 8.5.
            TaxRules.Normalize(provider.TaxSettings.Rate),
            provider.Version,
            provider.IsReadyToSend);
    }

    /// <summary>The profile of a loaded Provider with the read link of its logo (null when it has none).</summary>
    public static async Task<ProviderProfile> FromAsync(
        Provider provider,
        IFileStorage fileStorage,
        CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(provider);
        ArgumentNullException.ThrowIfNull(fileStorage);

        var logoUrl = provider.LogoBlobName is { } blobName
            ? await fileStorage.GetReadUrlAsync(IFileStorage.LogosContainer, blobName, cancellationToken)
            : null;

        return From(provider) with { LogoUrl = logoUrl };
    }
}