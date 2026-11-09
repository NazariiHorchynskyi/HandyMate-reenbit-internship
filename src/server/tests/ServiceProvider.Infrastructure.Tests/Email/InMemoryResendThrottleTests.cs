using System.Collections.Concurrent;

using Microsoft.Extensions.Options;

using ServiceProvider.Infrastructure.Email;

namespace ServiceProvider.Infrastructure.Tests.Email;

public sealed class InMemoryResendThrottleTests
{
    private static readonly DateTimeOffset Start = new(2026, 11, 5, 10, 0, 0, TimeSpan.Zero);

    private readonly MutableTimeProvider _clock = new(Start);
    private readonly InMemoryResendThrottle _throttle;

    public InMemoryResendThrottleTests()
    {
        _throttle = new InMemoryResendThrottle(_clock, Options.Create(new ResendThrottleOptions()));
    }

    [Fact]
    public void TryAcquire_SecondCallInsideTheInterval_IsRefused()
    {
        Assert.True(_throttle.TryAcquire("a@example.com"));

        _clock.Now = Start.AddSeconds(59);

        Assert.False(_throttle.TryAcquire("a@example.com"));
    }

    [Fact]
    public void TryAcquire_AfterTheInterval_IsAllowedAgain()
    {
        Assert.True(_throttle.TryAcquire("a@example.com"));

        _clock.Now = Start.AddSeconds(60);

        Assert.True(_throttle.TryAcquire("a@example.com"));
        Assert.False(_throttle.TryAcquire("a@example.com"));
    }

    [Fact]
    public void TryAcquire_DifferentAddresses_DoNotShareASlot()
    {
        Assert.True(_throttle.TryAcquire("a@example.com"));
        Assert.True(_throttle.TryAcquire("b@example.com"));
    }

    [Theory]
    [InlineData("User@Example.com", "user@example.com")]
    [InlineData("USER@EXAMPLE.COM", "user@example.com")]
    public void TryAcquire_SameAddressInAnotherCase_SharesTheSlot(string first, string second)
    {
        // Identity treats these as one account (it looks users up by the upper-case email), so the limit must too.
        Assert.True(_throttle.TryAcquire(first));
        Assert.False(_throttle.TryAcquire(second));
    }

    [Fact]
    public void TryAcquire_ParallelCallsForOneAddress_GiveTheSlotToExactlyOne()
    {
        var results = new ConcurrentBag<bool>();

        Parallel.For(0, 500, new ParallelOptions { MaxDegreeOfParallelism = 32 }, _ => results.Add(_throttle.TryAcquire("race@example.com")));

        Assert.Equal(1, results.Count(allowed => allowed));
    }

    [Fact]
    public void TryAcquire_ParallelCallsAfterTheIntervalExpired_GiveTheSlotToExactlyOne()
    {
        Assert.True(_throttle.TryAcquire("race@example.com"));
        _clock.Now = Start.AddMinutes(5);
        var results = new ConcurrentBag<bool>();

        Parallel.For(0, 500, new ParallelOptions { MaxDegreeOfParallelism = 32 }, _ => results.Add(_throttle.TryAcquire("race@example.com")));

        Assert.Equal(1, results.Count(allowed => allowed));
    }

    [Fact]
    public void TryAcquire_UsesTheConfiguredInterval()
    {
        var throttle = new InMemoryResendThrottle(
            _clock, Options.Create(new ResendThrottleOptions { ResendInterval = TimeSpan.FromMinutes(10) }));
        Assert.True(throttle.TryAcquire("a@example.com"));

        _clock.Now = Start.AddMinutes(9);
        Assert.False(throttle.TryAcquire("a@example.com"));

        _clock.Now = Start.AddMinutes(10);
        Assert.True(throttle.TryAcquire("a@example.com"));
    }

    [Fact]
    public void TryAcquire_ManyAddresses_StillWorksAfterCleanupRuns()
    {
        // More calls than the cleanup period: expired slots are removed on the way, fresh ones stay.
        for (var i = 0; i < 600; i++)
        {
            Assert.True(_throttle.TryAcquire($"user{i}@example.com"));
        }

        _clock.Now = Start.AddSeconds(61);
        for (var i = 0; i < 600; i++)
        {
            Assert.True(_throttle.TryAcquire($"user{i}@example.com"));
        }

        Assert.False(_throttle.TryAcquire("user599@example.com"));
    }

    private sealed class MutableTimeProvider(DateTimeOffset now) : TimeProvider
    {
        public DateTimeOffset Now { get; set; } = now;

        public override DateTimeOffset GetUtcNow() => Now;
    }
}