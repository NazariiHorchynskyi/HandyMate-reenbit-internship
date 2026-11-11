using ServiceProvider.Application.Providers.GetProvider;

namespace ServiceProvider.Api.Dto;

/// <summary>A Provider's Company profile. Business name, phones, address and logo come with Stories 1.5 and 1.7.</summary>
/// <param name="Id">The Provider id.</param>
/// <param name="TimeZoneId">IANA time zone, e.g. "America/Chicago", detected by the browser at sign-up.</param>
/// <param name="TrialStartedAt">When the Trial started (UTC).</param>
public sealed record ProviderProfileResponse(Guid Id, string TimeZoneId, DateTimeOffset TrialStartedAt)
{
    public static ProviderProfileResponse From(ProviderProfile profile)
    {
        ArgumentNullException.ThrowIfNull(profile);

        return new ProviderProfileResponse(profile.Id, profile.TimeZoneId, profile.TrialStartedAt);
    }
}