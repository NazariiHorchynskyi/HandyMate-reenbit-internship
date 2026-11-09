namespace ServiceProvider.Application.Tests;

/// <summary>A clock that always returns the same time, so tests can check the exact Trial start.</summary>
internal sealed class FixedTimeProvider(DateTimeOffset utcNow) : TimeProvider
{
    public override DateTimeOffset GetUtcNow() => utcNow;
}