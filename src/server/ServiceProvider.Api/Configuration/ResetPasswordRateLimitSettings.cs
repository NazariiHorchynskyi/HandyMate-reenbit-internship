namespace ServiceProvider.Api.Configuration;

/// <summary>
/// Requests to check a reset link or set a new password allowed per client IP in a fixed window, both endpoints together.
/// It slows down guessing tokens.
/// Set per environment, e.g. <c>RateLimiting__ResetPassword__PermitLimit</c> and <c>RateLimiting__ResetPassword__Window</c> (<c>00:15:00</c>).
/// </summary>
internal sealed class ResetPasswordRateLimitSettings : IIpRateLimitSettings
{
    public const string SectionName = "RateLimiting:ResetPassword";
    public const string PolicyName = "reset-password";

    /// <summary>Requests per window. Default: 20, as confirm-email (Design Note 1.4-T1, decision 4).</summary>
    public int PermitLimit { get; init; } = 20;

    /// <summary>Window length. Default: 15 minutes.</summary>
    public TimeSpan Window { get; init; } = TimeSpan.FromMinutes(15);
}