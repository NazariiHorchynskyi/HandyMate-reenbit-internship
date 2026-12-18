namespace ServiceProvider.Api.Realtime;

/// <summary>
/// The limits of the anonymous Customer hub (Story 6.7, live updates T1, decision 3). Options, so a test can lower them; set per
/// environment, e.g. <c>Realtime__Customer__MaxConnectionsPerIp</c>.
/// </summary>
internal sealed class CustomerHubOptions
{
    public const string SectionName = "Realtime:Customer";

    /// <summary>Open connections allowed from one client IP; the next one is closed at once. Default: 20.</summary>
    public int MaxConnectionsPerIp { get; init; } = 20;

    /// <summary>How long a connection may stay open without calling <c>Watch</c>. Default: 10 seconds.</summary>
    public TimeSpan WatchTimeout { get; init; } = TimeSpan.FromSeconds(10);

    /// <summary>The largest message the hub reads, in bytes; a larger one closes the connection. Default: 1 KB.</summary>
    public long MaximumReceiveMessageSize { get; init; } = 1024;
}