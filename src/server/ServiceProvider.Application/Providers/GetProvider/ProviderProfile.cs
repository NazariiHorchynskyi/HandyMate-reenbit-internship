using ServiceProvider.Domain.Providers;

namespace ServiceProvider.Application.Providers.GetProvider;

/// <summary>
/// The Company profile of a Provider, as returned by the read, onboarding and edit endpoints. The logo and the profile
/// email come with Story 1.7.
/// </summary>
/// <param name="Id">The Provider id.</param>
/// <param name="TimeZoneId">IANA time zone, e.g. "America/Chicago".</param>
/// <param name="TrialStartedAt">When the Trial started (UTC).</param>
/// <param name="BusinessName">The business or brand name; null when not set.</param>
/// <param name="Phones">The phone numbers as 10 digits, in their saved order; empty when none.</param>
/// <param name="Address">The address; null when every part is empty.</param>
/// <param name="Version">The edit-conflict version; an edit sends it back.</param>
/// <param name="ReadyToSend">Whether Documents can be sent (<see cref="Provider.IsReadyToSend"/>).</param>
public sealed record ProviderProfile(
    Guid Id,
    string TimeZoneId,
    DateTimeOffset TrialStartedAt,
    string? BusinessName,
    IReadOnlyList<string> Phones,
    PostalAddress? Address,
    int Version,
    bool ReadyToSend)
{
    /// <summary>The profile of a loaded Provider.</summary>
    public static ProviderProfile From(Provider provider)
    {
        ArgumentNullException.ThrowIfNull(provider);

        return new ProviderProfile(
            provider.Id,
            provider.TimeZoneId,
            provider.TrialStartedAt,
            provider.BusinessName,
            [.. provider.Phones.Select(phone => phone.Number)],
            provider.Address.IsEmpty ? null : provider.Address,
            provider.Version,
            provider.IsReadyToSend);
    }
}