namespace ServiceProvider.Domain.Providers;

/// <summary>
/// The business account of one service provider. Each sign-in user owns exactly one Provider;
/// all business data (customers, jobs, documents) will belong to a Provider.
/// </summary>
public sealed class Provider
{
    // Used by EF Core to materialize rows; application code uses Create.
    private Provider()
    {
        TimeZoneId = string.Empty;
    }

    public Guid Id { get; private set; }

    /// <summary>The Identity user that owns this Provider (one to one).</summary>
    public Guid UserId { get; private set; }

    /// <summary>Sign-up time in UTC; the Trial is counted from it (Epic 9).</summary>
    public DateTimeOffset TrialStartedAt { get; private set; }

    /// <summary>IANA time zone, e.g. "America/Chicago", detected by the browser at sign-up.</summary>
    public string TimeZoneId { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    /// <summary>Creates the Provider for a new account. <paramref name="utcNow"/> becomes the Trial start.</summary>
    public static Provider Create(Guid userId, DateTimeOffset utcNow, string timeZoneId)
    {
        if (userId == Guid.Empty)
        {
            throw new ArgumentException("User id is required.", nameof(userId));
        }

        // The Trial is counted in UTC. SQL Server datetimeoffset keeps any offset as given,
        // so a local time would be stored silently; fail early and clearly instead.
        if (utcNow.Offset != TimeSpan.Zero)
        {
            throw new ArgumentException("Time must be in UTC.", nameof(utcNow));
        }

        ArgumentException.ThrowIfNullOrWhiteSpace(timeZoneId);

        return new Provider
        {
            // Version 7 GUIDs are time-ordered, which keeps the primary key index compact.
            Id = Guid.CreateVersion7(utcNow),
            UserId = userId,
            TrialStartedAt = utcNow,
            TimeZoneId = timeZoneId,
            CreatedAt = utcNow,
        };
    }
}