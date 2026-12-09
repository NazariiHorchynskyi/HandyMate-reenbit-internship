using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Invoices;
using ServiceProvider.Domain.Customers;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Infrastructure.Persistence.Configurations;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// Adds an Invoice and saves it through <see cref="AppDbContext"/> (Story 5.2, Design Note 5.2-T1). The Job and the Provider are
/// loaded through their own repositories on the same context, so one <see cref="SaveChangesAsync"/> writes the Invoice with its
/// Line items and the Provider's new number and version in one transaction.
/// </summary>
internal sealed class InvoiceRepository(AppDbContext dbContext) : IInvoiceRepository
{
    private const int ForeignKeyViolation = 547;

    public void Add(Invoice invoice) => dbContext.Invoices.Add(invoice);

    // Through the isolation filter; archived Customers count (a Job can be made for one).
    public Task<Customer?> FindCustomerAsync(Guid customerId, CancellationToken cancellationToken) =>
        dbContext.Customers.SingleOrDefaultAsync(customer => customer.Id == customerId, cancellationToken);

    public async Task<InvoiceSaveResult> SaveChangesAsync(CancellationToken cancellationToken)
    {
        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
            return InvoiceSaveResult.Saved;
        }
        catch (DbUpdateConcurrencyException)
        {
            // The Provider's UPDATE matched no row: its Version (a concurrency token) changed after the load, so another save
            // won (a profile edit, another Estimate or Invoice that took a number). Forget everything tracked, so the next load
            // reads the rows as they are now.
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