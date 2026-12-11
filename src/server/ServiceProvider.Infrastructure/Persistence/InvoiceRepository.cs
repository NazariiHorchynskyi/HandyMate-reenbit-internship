using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Invoices;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Domain.Jobs;
using ServiceProvider.Infrastructure.Persistence.Configurations;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// Adds an Invoice (Story 5.2, Design Note 5.2-T1), finds one (Story 5.3, Design Note 5.3-T1) and saves it through <see cref="AppDbContext"/>. The Job, the Provider and the Customer are
/// loaded through their own repositories on the same context, so one <see cref="SaveChangesAsync"/> writes the Invoice with its
/// Line items and the Provider's new number and version in one transaction.
/// </summary>
internal sealed class InvoiceRepository(AppDbContext dbContext) : IInvoiceRepository
{
    private const int ForeignKeyViolation = 547;

    public void Add(Invoice invoice) => dbContext.Invoices.Add(invoice);

    // Tracked, with the Line items, through the isolation filter: another Provider's Invoice is null, as a missing one.
    public Task<Invoice?> FindAsync(Guid invoiceId, CancellationToken cancellationToken) =>
        dbContext.Invoices.Include(invoice => invoice.Items).SingleOrDefaultAsync(invoice => invoice.Id == invoiceId, cancellationToken);

    // Tracked, through the isolation filter, so Paid in cash saves the Invoice and the Job in one save; the Job's Version is a
    // concurrency token, so an edit or a Cancel of the Job after this read refuses the save.
    public Task<Job?> FindJobAsync(Invoice invoice, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(invoice);

        return dbContext.Jobs.SingleOrDefaultAsync(job => job.Id == invoice.JobId, cancellationToken);
    }

    // Only the time zone is read, with no tracking; another Provider's row is hidden by the isolation filter.
    public Task<string?> FindTimeZoneAsync(Invoice invoice, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(invoice);

        return dbContext.Providers
            .Where(provider => provider.Id == invoice.ProviderId)
            .Select(provider => (string?)provider.TimeZoneId)
            .SingleOrDefaultAsync(cancellationToken);
    }

    public async Task<InvoiceSaveResult> SaveChangesAsync(CancellationToken cancellationToken)
    {
        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
            return InvoiceSaveResult.Saved;
        }
        catch (DbUpdateConcurrencyException)
        {
            // An UPDATE matched no row, so another save won: the Provider's Version (a concurrency token) changed after the load (a
            // profile edit, another Estimate or Invoice that took a number), or the Invoice's Version or LinkToken (both concurrency
            // tokens) changed, or the Invoice was deleted. Forget everything tracked, so the next load reads the rows as they are now.
            dbContext.ChangeTracker.Clear();
            return InvoiceSaveResult.ChangedElsewhere;
        }
        catch (DbUpdateException exception) when (SaveFailure.IsDeadlockVictim(exception))
        {
            // Rolled back as the victim of a deadlock with another save (for example another create for the same Provider or Job): it
            // lost, so it is the same answer as any lost save, and the handler reads the Job again to tell which.
            dbContext.ChangeTracker.Clear();
            return InvoiceSaveResult.ChangedElsewhere;
        }
        catch (DbUpdateException exception) when (IsInvoiceRefused(exception))
        {
            // The Invoice's INSERT was refused: a second Invoice for the Job (a double tap that both passed the check) is the
            // same answer as a Job that already has one; the same number twice means two saves took it from the same Provider
            // version; a missing Job (deleted after the lookup) breaks the foreign key. Nothing was saved (one transaction).
            var index = SaveFailure.DuplicateIndexOf(exception);
            dbContext.ChangeTracker.Clear();
            return index is not null && index.Contains(InvoiceConfiguration.JobIdIndexName, StringComparison.Ordinal)
                ? InvoiceSaveResult.AlreadyExists
                : InvoiceSaveResult.ChangedElsewhere;
        }
    }

    private static bool IsInvoiceRefused(DbUpdateException exception) =>
        SaveFailure.DuplicateIndexOf(exception) is { } index
            ? index.Contains(InvoiceConfiguration.JobIdIndexName, StringComparison.Ordinal)
                || index.Contains(InvoiceConfiguration.NumberIndexName, StringComparison.Ordinal)
            : exception.InnerException is SqlException { Number: ForeignKeyViolation } sqlException
                && sqlException.Message.Contains(InvoiceConfiguration.JobForeignKeyName, StringComparison.Ordinal);
}