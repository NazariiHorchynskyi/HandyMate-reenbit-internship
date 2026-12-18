namespace ServiceProvider.Api.Realtime;

/// <summary>
/// The settings of the signed-in Provider's hub (Story 6.7, live updates T1). Options, so a test can lower them; set per environment,
/// e.g. <c>Realtime__Provider__SessionCheckInterval</c>.
/// </summary>
internal sealed class ProviderHubOptions
{
    public const string SectionName = "Realtime:Provider";

    /// <summary>The largest <see cref="SessionCheckInterval"/> allowed: a larger value is refused at start.</summary>
    public static readonly TimeSpan MaxSessionCheckInterval = TimeSpan.FromHours(1);

    /// <summary>
    /// How often an open connection asks whether its session is still active; a session ended by a sign-out, a password change or
    /// reset, or a reused refresh token closes the connection at the next check. Default: 1 minute, at most
    /// <see cref="MaxSessionCheckInterval"/>. A check that gets no answer within this time counts as failed.
    /// </summary>
    public TimeSpan SessionCheckInterval { get; init; } = TimeSpan.FromMinutes(1);

    /// <summary>
    /// How many checks in a row may fail (an error or no answer in time) before the connection is closed. A single failure keeps the
    /// connection, since a short database fault is not a revoked session; a lasting one closes it, so a revoked session is not kept
    /// open while the database is down, and the client's reconnect asks the session again. Default: 3.
    /// </summary>
    public int MaxFailedSessionChecks { get; init; } = 3;
}