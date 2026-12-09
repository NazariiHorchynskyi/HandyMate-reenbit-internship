using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Infrastructure.Persistence.Configurations;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// Adds an Estimate and saves it through <see cref="AppDbContext"/> (Story 4.1, Design Note 4.1-T1). The Job and the Provider
/// are loaded through their own repositories on the same context, so one <see cref="SaveChangesAsync"/> writes the Estimate,
/// the Provider's new number and version, and any status change of a Job's Estimate in one transaction.
/// </summary>
internal sealed class EstimateRepository(AppDbContext dbContext) : IEstimateRepository
{
    // SQL Server error numbers of a duplicate key in a unique index and in a unique constraint.
    private const int UniqueIndexViolation = 2601;
    private const int UniqueConstraintViolation = 2627;

    public void Add(Estimate estimate) => dbContext.Estimates.Add(estimate);

    // Tracked, with the Line items, through the isolation filter: another Provider's Estimate is null, as a missing one.
    public Task<Estimate?> FindAsync(Guid estimateId, CancellationToken cancellationToken) =>
        dbContext.Estimates.Include(estimate => estimate.Items).SingleOrDefaultAsync(estimate => estimate.Id == estimateId, cancellationToken);

    // The Line items are owned, so the next save deletes them with the Estimate; the Job (if tracked) is left without one.
    public void Remove(Estimate estimate) => dbContext.Estimates.Remove(estimate);

    // Through the isolation filter: the Estimate is the Provider's own, so its Job's Invoice is too.
    public Task<bool> JobHasInvoiceAsync(Guid jobId, CancellationToken cancellationToken) =>
        dbContext.Invoices.AnyAsync(invoice => invoice.JobId == jobId, cancellationToken);

    // Through the isolation filter; archived Customers count (a Job can be made for one).
    public Task<Customer?> FindCustomerAsync(Guid customerId, CancellationToken cancellationToken) =>
        dbContext.Customers.SingleOrDefaultAsync(customer => customer.Id == customerId, cancellationToken);

    public async Task<EstimateSaveResult> SaveChangesAsync(CancellationToken cancellationToken)
    {
        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
            return EstimateSaveResult.Saved;
        }
        catch (DbUpdateConcurrencyException)
        {
            // The UPDATE or DELETE matched no row: the Provider's or the Estimate's Version (a concurrency token) changed after the
            // load, or the Estimate's LinkToken did (also a concurrency token: a first Generate link saved meanwhile, which also
            // stops an edit, cancel or delete loaded before it), so another save won. Forget everything tracked, so the next load
            // reads the rows as they are now.
            dbContext.ChangeTracker.Clear();
            return EstimateSaveResult.ChangedElsewhere;
        }
        catch (DbUpdateException exception) when (DuplicateIndexOf(exception) is { } index)
        {
            // A second Estimate for the Job (a double tap that both passed the check): the same answer as a Job that
            // already has one. The same number twice means two saves took it from the same Provider version.
            if (index.Contains(EstimateConfiguration.JobIdIndexName, StringComparison.Ordinal))
            {
                dbContext.ChangeTracker.Clear();
                return EstimateSaveResult.AlreadyExists;
            }

            if (index.Contains(EstimateConfiguration.NumberIndexName, StringComparison.Ordinal))
            {
                dbContext.ChangeTracker.Clear();
                return EstimateSaveResult.ChangedElsewhere;
            }

            throw;
        }
    }

    // The message of a unique key violation (it names the index), or null for any other database error.
    private static string? DuplicateIndexOf(DbUpdateException exception) =>
        exception.InnerException is SqlException { Number: UniqueIndexViolation or UniqueConstraintViolation } sqlException
            ? sqlException.Message
            : null;
}