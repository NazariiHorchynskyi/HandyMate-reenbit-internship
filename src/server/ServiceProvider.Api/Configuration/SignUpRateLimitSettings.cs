namespace ServiceProvider.Api.Configuration;

/// <summary>
/// Sign-up attempts allowed per client IP in a fixed window. It slows down checking which emails are registered (D6).
/// Set per environment, e.g. <c>RateLimiting__SignUp__PermitLimit</c> and <c>RateLimiting__SignUp__Window</c> (<c>00:15:00</c>).
/// </summary>
internal sealed class SignUpRateLimitSettings : IIpRateLimitSettings
{
    public const string SectionName = "RateLimiting:SignUp";
    public const string PolicyName = "sign-up";

    /// <summary>
    /// Attempts per window, failed ones included. Default: 20, because mobile carriers put many users behind one IP
    /// (Design Note, section 7, question 3).
    /// </summary>
    public int PermitLimit { get; init; } = 20;

    /// <summary>Window length. Default: 15 minutes.</summary>
    public TimeSpan Window { get; init; } = TimeSpan.FromMinutes(15);
}