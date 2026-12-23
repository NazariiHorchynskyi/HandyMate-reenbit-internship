using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Estimates.ListEstimates;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// Reads the Estimates list rows through <see cref="AppDbContext"/> in one SQL query (Design Note 4.13-T1). No explicit check
/// of the current Provider here: the <see cref="AppDbContext.ProviderIsolationFilter"/> query filter adds it to the SQL for
/// Estimates, Jobs and Customers. The details follow the one rule (<see cref="EstimateDetailsQuery"/>, BUG-054). No Line items are loaded.
/// </summary>
internal sealed class EstimateListReader(AppDbContext dbContext) : IEstimateListReader
{
    public async Task<IReadOnlyList<EstimateListItem>> ListAsync(CancellationToken cancellationToken) =>
        await (
            from shown in dbContext.Estimates.AsNoTracking().WithDetails(dbContext.Jobs, dbContext.Customers)
            let estimate = shown.Estimate
            // Number is "E-" plus four digits with zeros on the left (EstimateRules.FormatNumber), so the text order is the number
            // order for Estimates made on the same day. It stops matching after E-9999: a Provider's data is deleted after 2 years,
            // so that is not reachable, but a change of the format must revisit this.
            orderby estimate.CreatedOn descending, estimate.Number descending
            select new EstimateListItem(
                estimate.Id,
                estimate.Number,
                estimate.Status,
                estimate.CreatedOn,
                estimate.Total,
                estimate.JobId,
                shown.JobTitle,
                shown.CustomerName,
                shown.Address))
            .ToListAsync(cancellationToken);
}