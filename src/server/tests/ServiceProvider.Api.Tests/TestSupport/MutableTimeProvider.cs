namespace ServiceProvider.Api.Tests.TestSupport;

/// <summary>A clock a test can move forward, e.g. past the 30-second refresh grace period.</summary>
internal sealed class MutableTimeProvider(DateTimeOffset utcNow) : TimeProvider
{
    private DateTimeOffset _utcNow = utcNow;

    public override DateTimeOffset GetUtcNow() => _utcNow;

    public void Advance(TimeSpan time) => _utcNow += time;
}