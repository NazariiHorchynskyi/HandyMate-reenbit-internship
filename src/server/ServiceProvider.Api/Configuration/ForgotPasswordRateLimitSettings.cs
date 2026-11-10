namespace ServiceProvider.Api.Configuration;

/// <summary>
/// Requests for a password reset link allowed per client IP in a fixed window. It slows down mail-bombing and
/// checking which emails are registered (D6). The limit of one email per address is separate (<c>PasswordReset:ResendInterval</c>).
/// Set per environment, e.g. <c>RateLimiting__ForgotPassword__PermitLimit</c> and <c>RateLimiting__ForgotPassword__Window</c> (<c>00:15:00</c>).
/// </summary>
internal sealed class ForgotPasswordRateLimitSettings : IIpRateLimitSettings
{
    public const string SectionName = "RateLimiting:ForgotPassword";
    public const string PolicyName = "forgot-password";

    /// <summary>Requests per window. Default: 10, as resend-confirmation (Design Note 1.4-T1, decision 4).</summary>
    public int PermitLimit { get; init; } = 10;

    /// <summary>Window length. Default: 15 minutes.</summary>
    public TimeSpan Window { get; init; } = TimeSpan.FromMinutes(15);
}