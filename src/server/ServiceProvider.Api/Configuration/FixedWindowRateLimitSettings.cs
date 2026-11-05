namespace ServiceProvider.Api.Configuration;

/// <summary>Attempts allowed per client IP in a fixed window; shared by the sign-up and sign-in policies.</summary>
internal abstract class FixedWindowRateLimitSettings
{
    /// <summary>
    /// Attempts per window, failed ones included. Default: 20, because mobile carriers put many users behind one IP
    /// (1.2-T1 Design Note, section 7, question 3).
    /// </summary>
    public int PermitLimit { get; init; } = 20;

    /// <summary>Window length. Default: 15 minutes.</summary>
    public TimeSpan Window { get; init; } = TimeSpan.FromMinutes(15);
}