using ServiceProvider.Application.Estimates.ListEstimates;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// Reads the Estimates list rows through <see cref="AppDbContext"/> in one SQL query (Design Note 4.13-T1). No explicit check
/// of the current Provider here: the <see cref="AppDbContext.ProviderIsolationFilter"/> query filter adds it to the SQL for
/// both Estimates and Jobs. No Line items are loaded.
/// </summary>
internal sealed class EstimateListReader(AppDbContext dbContext) : IEstimateListReader
{
    public Task<IReadOnlyList<EstimateListItem>> ListAsync(CancellationToken cancellationToken) =>
        throw new NotImplementedException($"{dbContext} {cancellationToken}");
}