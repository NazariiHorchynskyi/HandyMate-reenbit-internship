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
/// (<see cref="AppDbContext.ActAsProvider"/>), so the isolation guard checks the save of the answer and its event. An approval
/// also loads the Provider and the Job through the filter and saves the Invoice in the same save (Story 5.1, Design Note 5.1-T1).
/// </summary>
internal sealed class PublicEstimateRepository(AppDbContext dbContext) : IPublicEstimateRepository
{
    private const int ForeignKeyViolation = 547;

    // SQL Server error numbers of a duplicate key in a unique index and in a unique constraint.
    private const int UniqueIndexViolation = 2601;
    private const int UniqueConstraintViolation = 2627;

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

    // Tracked, through the isolation filter, which acts as the Estimate's Provider since FindByTokenAsync (decision 4): no
    // IgnoreQueryFilters here. The Job comes with its Invoice, so a Job that has one gets no second (decision 1). Split queries:
    // the Visits and the Invoice's Line items in one query would return Visits x Invoice items rows (review of PR #490).
    public async Task<InvoiceSource?> FindInvoiceSourceAsync(Estimate estimate, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(estimate);

        var provider = await dbContext.Providers.SingleOrDefaultAsync(each => each.Id == estimate.ProviderId, cancellationToken);
        var job = await dbContext.Jobs
            .Include(each => each.Invoice)
            .AsSplitQuery()
            .SingleOrDefaultAsync(each => each.Id == estimate.JobId, cancellationToken);

        return provider is null || job is null ? null : new InvoiceSource(provider, job);
    }

    public void AddInvoice(Invoice invoice) => dbContext.Invoices.Add(invoice);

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
        catch (DbUpdateException exception) when (IsInvoiceRefused(exception))
        {
            // The Invoice's INSERT was refused (Design Note 5.1-T1, section 2, step 6): a second Invoice for the Job or the same
            // number saved meanwhile (a unique index), or the Job deleted after the lookup (its foreign key). Nothing was saved
            // (one transaction) and no number is used; the next find reads the row as it is now.
            dbContext.ChangeTracker.Clear();
            return EstimateSaveResult.ChangedElsewhere;
        }
    }

    private static bool IsInvoiceRefused(DbUpdateException exception) =>
        exception.InnerException is SqlException sqlException
        && sqlException.Number switch
        {
            UniqueIndexViolation or UniqueConstraintViolation =>
                sqlException.Message.Contains(InvoiceConfiguration.JobIdIndexName, StringComparison.Ordinal)
                || sqlException.Message.Contains(InvoiceConfiguration.NumberIndexName, StringComparison.Ordinal),
            ForeignKeyViolation => sqlException.Message.Contains(InvoiceConfiguration.JobForeignKeyName, StringComparison.Ordinal),
            _ => false,
        };

    private static bool IsEstimateGone(DbUpdateException exception) =>
        exception.InnerException is SqlException { Number: ForeignKeyViolation } sqlException
        && sqlException.Message.Contains(EstimateEventConfiguration.EstimateForeignKeyName, StringComparison.Ordinal);
}