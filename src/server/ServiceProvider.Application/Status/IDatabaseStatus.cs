namespace ServiceProvider.Application.Status;

/// <summary>Port: what the application needs to know about the state of its database. Implemented in Infrastructure.</summary>
public interface IDatabaseStatus
{
    /// <summary>When the newest applied migration was created (UTC), or null for an empty database.</summary>
    Task<DateTimeOffset?> GetLastMigrationTimestampAsync(CancellationToken cancellationToken);
}