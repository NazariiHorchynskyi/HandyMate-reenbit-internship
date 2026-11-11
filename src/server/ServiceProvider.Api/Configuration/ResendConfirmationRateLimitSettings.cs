namespace ServiceProvider.Api.Configuration;

/// <summary>
/// Requests to resend the confirmation email allowed per client IP in a fixed window. It slows down mail-bombing and
/// checking which emails are registered (D6). The limit of one email per address is separate (<c>EmailConfirmation:ResendInterval</c>).
/// Set per environment, e.g. <c>RateLimiting__ResendConfirmation__PermitLimit</c> and <c>RateLimiting__ResendConfirmation__Window</c> (<c>00:15:00</c>).
/// </summary>
internal sealed class ResendConfirmationRateLimitSettings : IIpRateLimitSettings
{
    public const string SectionName = "RateLimiting:ResendConfirmation";
    public const string PolicyName = "resend-confirmation";

    /// <summary>Requests per window. Default: 10 (agreed 2026-11-05).</summary>
    public int PermitLimit { get; init; } = 10;

    /// <summary>Window length. Default: 15 minutes.</summary>
    public TimeSpan Window { get; init; } = TimeSpan.FromMinutes(15);
}