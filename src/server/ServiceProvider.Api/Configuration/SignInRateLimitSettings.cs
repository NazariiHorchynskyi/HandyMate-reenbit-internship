namespace ServiceProvider.Api.Configuration;

/// <summary>
/// Sign-in attempts allowed per client IP in a fixed window. It slows down password guessing and checking which
/// emails are registered (D6). Set per environment, e.g. <c>RateLimiting__SignIn__PermitLimit</c> and
/// <c>RateLimiting__SignIn__Window</c> (<c>00:15:00</c>).
/// </summary>
internal sealed class SignInRateLimitSettings : IIpRateLimitSettings
{
    public const string SectionName = "RateLimiting:SignIn";
    public const string PolicyName = "sign-in";

    /// <summary>
    /// Attempts per window, failed ones included. Default: 20, because mobile carriers put many users behind one IP
    /// (1.2-T1 Design Note, section 7, question 3).
    /// </summary>
    public int PermitLimit { get; init; } = 20;

    /// <summary>Window length. Default: 15 minutes.</summary>
    public TimeSpan Window { get; init; } = TimeSpan.FromMinutes(15);
}
