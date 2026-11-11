namespace ServiceProvider.Api.Configuration;

/// <summary>
/// Requests to confirm an email allowed per client IP in a fixed window. It slows down guessing tokens.
/// Set per environment, e.g. <c>RateLimiting__ConfirmEmail__PermitLimit</c> and <c>RateLimiting__ConfirmEmail__Window</c> (<c>00:15:00</c>).
/// </summary>
internal sealed class ConfirmEmailRateLimitSettings : IIpRateLimitSettings
{
    public const string SectionName = "RateLimiting:ConfirmEmail";
    public const string PolicyName = "confirm-email";

    /// <summary>Requests per window. Default: 20 (agreed 2026-11-05).</summary>
    public int PermitLimit { get; init; } = 20;

    /// <summary>Window length. Default: 15 minutes.</summary>
    public TimeSpan Window { get; init; } = TimeSpan.FromMinutes(15);
}