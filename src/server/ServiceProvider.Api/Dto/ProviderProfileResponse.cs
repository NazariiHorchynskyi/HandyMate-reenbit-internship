using System.Text.Json.Serialization;

using ServiceProvider.Application.Providers.GetProvider;

namespace ServiceProvider.Api.Dto;

/// <summary>A Provider's Company profile.</summary>
/// <param name="Id">The Provider id.</param>
/// <param name="TimeZoneId">IANA time zone, e.g. "America/Chicago", detected by the browser at sign-up and changed with <c>PUT /api/providers/{id}/tax-and-time-zone</c>. A zone saved at sign-up may be outside the US list that the edit accepts.</param>
/// <param name="TrialStartedAt">When the Trial started (UTC).</param>
/// <param name="BusinessName">The business or brand name; null when not set (a Provider who skipped onboarding).</param>
/// <param name="Phones">The phone numbers as 10 digits, e.g. <c>5552345678</c>, in their saved order; empty when none. The client formats them.</param>
/// <param name="Address">The address as one line of text, in its cleaned-up form, e.g. <c>12 Main St, Apt 4</c>; null when there is none.</param>
/// <param name="Email">The business email shown on Documents, as saved; null when there is none. Copied from the sign-in email at sign-up, then edited on its own: it never falls back to the sign-in email.</param>
/// <param name="TaxName">The tax name shown on Documents, e.g. <c>Sales tax</c>, in its cleaned-up form; null when there is no tax (the rate is 0).</param>
/// <param name="TaxRate">The tax rate in percent without trailing zeros, e.g. <c>8.875</c> or <c>8.5</c>; 0 when there is no tax, which is also the rate of a new account.</param>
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
    string? TaxName,
    [property: JsonNumberHandling(JsonNumberHandling.Strict)] decimal TaxRate,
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
            profile.TaxName,
            profile.TaxRate,
            profile.Version,
            profile.ReadyToSend,
            profile.LogoUrl);
    }
}