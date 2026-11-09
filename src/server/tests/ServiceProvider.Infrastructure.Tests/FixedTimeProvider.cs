namespace ServiceProvider.Infrastructure.Tests;

/// <summary>A clock that always returns the same time, so tests can check exact token times.</summary>
internal sealed class FixedTimeProvider(DateTimeOffset utcNow) : TimeProvider
{
    public override DateTimeOffset GetUtcNow() => utcNow;
}