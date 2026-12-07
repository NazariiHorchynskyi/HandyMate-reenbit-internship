using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Estimates.PublicEstimates;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Infrastructure.Persistence.Configurations;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// The one writer without a signed-in Provider (Story 4.8, Design Note 4.8-T1, decision 1): finds the Estimate by its exact link
/// token, ignoring the isolation filter, then makes the context act as that Estimate's Provider
/// (<see cref="AppDbContext.ActAsProvider"/>), so the isolation guard checks the save of the answer and its event.
/// </summary>
internal sealed class PublicEstimateRepository(AppDbContext dbContext) : IPublicEstimateRepository
{
    private const int ForeignKeyViolation = 547;

    public async Task<PublicEstimateTarget?> FindByTokenAsync(string token, CancellationToken cancellationToken)
    {
        // Tracked, by the exact token (a binary collation: case-sensitive), with the Provider's time zone in the same query. No
        // AsNoTracking anywhere: in a join it would stop the tracking of the whole query; only the time zone of the Provider is read.
        var found = await (
            from estimate in dbContext.Estimates.IgnoreQueryFilters([AppDbContext.ProviderIsolationFilter])
            join provider in dbContext.Providers.IgnoreQueryFilters([AppDbContext.ProviderIsolationFilter])
                on estimate.ProviderId equals provider.Id
            where estimate.LinkToken == token
            select new { Estimate = estimate, provider.TimeZoneId })
            .SingleOrDefaultAsync(cancellationToken);

        if (found is null)
        {
            return null;
        }

        // From here on the filter and the save guard act as the Estimate's own Provider.
        dbContext.ActAsProvider(found.Estimate.ProviderId);
        return new PublicEstimateTarget(found.Estimate, found.TimeZoneId);
    }

    public void AddEvent(EstimateEvent estimateEvent) => dbContext.EstimateEvents.Add(estimateEvent);

    public Task<InvoiceSource?> FindInvoiceSourceAsync(Estimate estimate, CancellationToken cancellationToken) =>
        throw new NotImplementedException("5.1-T1");

    public void AddInvoice(Invoice invoice) => throw new NotImplementedException("5.1-T1");

    public async Task<EstimateSaveResult> SaveChangesAsync(CancellationToken cancellationToken)
    {
        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
            return EstimateSaveResult.Saved;
        }
        catch (DbUpdateConcurrencyException)
        {
            // The UPDATE matched no row: the Estimate's Version changed after the load (another answer, an edit or a Cancel won).
            // Forget everything tracked, so the next find reads the row as it is now.
            dbContext.ChangeTracker.Clear();
            return EstimateSaveResult.ChangedElsewhere;
        }
        catch (DbUpdateException exception) when (IsEstimateGone(exception))
        {
            // The Provider deleted the Draft after the lookup: SQL Server refuses the event's INSERT before EF sees the zero-row
            // UPDATE. Nothing was saved (one transaction); the next find reads the row as it is now (gone).
            dbContext.ChangeTracker.Clear();
            return EstimateSaveResult.ChangedElsewhere;
        }
    }

    private static bool IsEstimateGone(DbUpdateException exception) =>
        exception.InnerException is SqlException { Number: ForeignKeyViolation } sqlException
        && sqlException.Message.Contains(EstimateEventConfiguration.EstimateForeignKeyName, StringComparison.Ordinal);
}