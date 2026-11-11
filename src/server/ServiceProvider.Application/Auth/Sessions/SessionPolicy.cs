namespace ServiceProvider.Application.Auth.Sessions;

/// <summary>
/// Session rules from decision D4 and the 1.3-T2 Design Note. Constants, not settings, so configuration cannot
/// make a session longer.
/// </summary>
public static class SessionPolicy
{
    /// <summary>
    /// D4: at most one week. Every refresh issues a new token valid for this long, so the user signs in again
    /// only after 7 days without using the app.
    /// </summary>
    public static readonly TimeSpan RefreshTokenLifetime = TimeSpan.FromDays(7);

    /// <summary>
    /// A token used again within this time after its rotation is rejected without revoking its family:
    /// two tabs refreshing at the same moment is not theft (Design Note, decision 4).
    /// </summary>
    public static readonly TimeSpan RefreshReuseGracePeriod = TimeSpan.FromSeconds(30);

    /// <summary>
    /// Longer input is rejected without a database call. Issued tokens are 43 characters (32 bytes, Base64Url).
    /// </summary>
    public const int RefreshTokenMaxLength = 128;
}