using System.Text.Json.Serialization;

using ServiceProvider.Application.Providers.GetProvider;

namespace ServiceProvider.Api.Dto;

/// <summary>A Provider's Company profile. The logo and the profile email come with Story 1.7.</summary>
/// <param name="Id">The Provider id.</param>
/// <param name="TimeZoneId">IANA time zone, e.g. "America/Chicago", detected by the browser at sign-up.</param>
/// <param name="TrialStartedAt">When the Trial started (UTC).</param>
/// <param name="BusinessName">The business or brand name; null when not set.</param>
/// <param name="Phones">The phone numbers as 10 digits, e.g. <c>5552345678</c>, in their saved order; empty when none. The client formats them.</param>
/// <param name="Address">The address; null when every part is empty.</param>
/// <param name="Version">The edit-conflict version; send it back with <c>PUT</c>.</param>
/// <param name="ReadyToSend">Whether Documents can be sent: a business name and at least one phone.</param>
public sealed record ProviderProfileResponse(
    Guid Id,
    string TimeZoneId,
    DateTimeOffset TrialStartedAt,
    string? BusinessName,
    IReadOnlyList<string> Phones,
    AddressDto? Address,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] int Version,
    bool ReadyToSend)
{
    public static ProviderProfileResponse From(ProviderProfile profile)
    {
        ArgumentNullException.ThrowIfNull(profile);

        return new ProviderProfileResponse(
            profile.Id,
            profile.TimeZoneId,
            profile.TrialStartedAt,
            profile.BusinessName,
            profile.Phones,
            profile.Address is { } address ? AddressDto.From(address) : null,
            profile.Version,
            profile.ReadyToSend);
    }
}