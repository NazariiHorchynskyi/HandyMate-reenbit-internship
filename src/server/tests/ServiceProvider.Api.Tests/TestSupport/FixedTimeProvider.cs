namespace ServiceProvider.Api.Tests.TestSupport;

/// <summary>A clock that always returns the same time, e.g. to issue a token that is already expired.</summary>
internal sealed class FixedTimeProvider(DateTimeOffset utcNow) : TimeProvider
{
    public override DateTimeOffset GetUtcNow() => utcNow;
}