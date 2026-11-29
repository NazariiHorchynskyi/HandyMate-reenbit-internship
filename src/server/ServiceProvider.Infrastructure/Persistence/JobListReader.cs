using ServiceProvider.Application.Jobs.ListJobs;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// Reads the Jobs list rows through <see cref="AppDbContext"/> in one SQL query (Design Note 3.7-T1). No explicit check of
/// the current Provider here: the <see cref="AppDbContext.ProviderIsolationFilter"/> query filter adds it to the SQL.
/// </summary>
internal sealed class JobListReader(AppDbContext dbContext) : IJobListReader
{
    public Task<IReadOnlyList<JobListItem>> ListAsync(DateTime localNow, CancellationToken cancellationToken)
    {
        // Keeps the constructor contract without a "parameter is unread" warning until commit (b) uses it.
        _ = (dbContext, localNow, cancellationToken);
        throw new NotImplementedException();
    }
}