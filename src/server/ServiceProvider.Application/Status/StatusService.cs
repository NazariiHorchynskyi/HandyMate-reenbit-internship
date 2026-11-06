namespace ServiceProvider.Application.Status;

public sealed class StatusService(IDatabaseStatus database, IApplicationInfo applicationInfo)
{
    public async Task<StatusResult> GetAsync(CancellationToken cancellationToken)
    {
        var lastMigration = await database.GetLastMigrationTimestampAsync(cancellationToken);
        return new StatusResult(applicationInfo.Version, applicationInfo.EnvironmentName, lastMigration);
    }
}