using System.Text.Json.Serialization;

using ServiceProvider.Application.Providers.GetProvider;

namespace ServiceProvider.Api.Dto;

/// <summary>A Provider's Company profile.</summary>
/// <param name="Id">The Provider id.</param>
/// <param name="TimeZoneId">IANA time zone, e.g. "America/Chicago", detected by the browser at sign-up.</param>
/// <param name="TrialStartedAt">When the Trial started (UTC).</param>
/// <param name="BusinessName">The business or brand name; null when not set (a Provider who skipped onboarding).</param>
/// <param name="Phones">The phone numbers as 10 digits, e.g. <c>5552345678</c>, in their saved order; empty when none. The client formats them.</param>
/// <param name="Address">The address as one line of text, in its cleaned-up form, e.g. <c>12 Main St, Apt 4</c>; null when there is none.</param>
/// <param name="Email">The business email shown on Documents, as saved; null when there is none. Copied from the sign-in email at sign-up, then edited on its own: it never falls back to the sign-in email.</param>
/// <param name="Version">The edit-conflict version; send it back with <c>PUT</c>.</param>
/// <param name="ReadyToSend">Whether Documents can be sent: a business name and at least one phone.</param>
/// <param name="LogoUrl">A read-only link to the logo image, valid for 15 minutes (a new one comes with every answer); null when there is no logo, or when the link could not be made because the storage is unavailable (the profile itself is still correct: read it again later). The image is private: only this link opens it.</param>
public sealed record ProviderProfileResponse(
    Guid Id,
    string TimeZoneId,
    DateTimeOffset TrialStartedAt,
    string? BusinessName,
    IReadOnlyList<string> Phones,
    string? Address,
    string? Email,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] int Version,
    bool ReadyToSend,
    string? LogoUrl)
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
            profile.Address,
            profile.Email,
            profile.Version,
            profile.ReadyToSend,
            profile.LogoUrl);
    }
}