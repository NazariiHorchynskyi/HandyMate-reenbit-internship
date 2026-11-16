namespace ServiceProvider.Api.Configuration;

/// <summary>
/// Password change requests allowed per client IP in a fixed window. It slows down guessing the current password with a
/// stolen session (Design Note 1.9-T1, decision 3); the caller already needs a valid access token.
/// Set per environment, e.g. <c>RateLimiting__ChangePassword__PermitLimit</c> and <c>RateLimiting__ChangePassword__Window</c> (<c>00:15:00</c>).
/// </summary>
internal sealed class ChangePasswordRateLimitSettings : IIpRateLimitSettings
{
    public const string SectionName = "RateLimiting:ChangePassword";
    public const string PolicyName = "change-password";

    /// <summary>Requests per window, failed ones included. Default: 10 (Design Note 1.9-T1, decision 3).</summary>
    public int PermitLimit { get; init; } = 10;

    /// <summary>Window length. Default: 15 minutes.</summary>
    public TimeSpan Window { get; init; } = TimeSpan.FromMinutes(15);
}