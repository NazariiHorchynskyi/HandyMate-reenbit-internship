using System.Collections.Concurrent;

using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Options;

using ServiceProvider.Application.Auth;

namespace ServiceProvider.Infrastructure.Email;

/// <summary>Settings of <see cref="InMemoryResendThrottle"/>, bound from the <c>EmailConfirmation</c> section.</summary>
public sealed class ResendThrottleOptions
{
    public const string SectionName = "EmailConfirmation";

    /// <summary>Time that must pass before another confirmation email goes to the same address. Default: 60 seconds.</summary>
    public TimeSpan ResendInterval { get; set; } = TimeSpan.FromSeconds(60);
}

/// <summary>
/// One confirmation email per address per interval, kept in memory: enough for one App Service instance, so with more instances
/// the limit is per instance (Design Note, section 5). The address is normalized the way Identity does, so
/// <c>User@x.com</c> and <c>user@x.com</c> share one slot.
/// </summary>
public sealed class InMemoryResendThrottle(TimeProvider timeProvider, IOptions<ResendThrottleOptions> options) : IResendThrottle
{
    // Expired entries are removed every this many calls, so the dictionary cannot grow without bound.
    private const int CleanupEveryCalls = 256;

    // Identity's default normalizer. Not injected: this class is a singleton and Identity registers the normalizer per scope.
    private static readonly UpperInvariantLookupNormalizer Normalizer = new();

    private readonly ConcurrentDictionary<string, DateTimeOffset> _lastSent = new(StringComparer.Ordinal);
    private int _calls;

    public bool TryAcquire(string email)
    {
        ArgumentNullException.ThrowIfNull(email);

        var key = Normalizer.NormalizeEmail(email) ?? email;
        var interval = options.Value.ResendInterval;
        var now = timeProvider.GetUtcNow();

        if (Interlocked.Increment(ref _calls) % CleanupEveryCalls == 0)
        {
            RemoveExpired(now, interval);
        }

        // Atomic: TryAdd and TryUpdate succeed for one caller only, so parallel requests cannot both get the slot.
        while (true)
        {
            if (_lastSent.TryGetValue(key, out var last))
            {
                if (now - last < interval)
                {
                    return false;
                }

                if (_lastSent.TryUpdate(key, now, last))
                {
                    return true;
                }
            }
            else if (_lastSent.TryAdd(key, now))
            {
                return true;
            }

            // Another request changed the entry between the read and the write: look at it again.
        }
    }

    private void RemoveExpired(DateTimeOffset now, TimeSpan interval)
    {
        foreach (var entry in _lastSent)
        {
            if (now - entry.Value >= interval)
            {
                // Removes only if the value is still the one that expired, never a slot taken in the meantime.
                _lastSent.TryRemove(entry);
            }
        }
    }
}