using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Invoices;
using ServiceProvider.Domain.Invoices;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>Finds an Invoice of the signed-in Provider and saves it through <see cref="AppDbContext"/> (Story 5.3, Design Note 5.3-T1).</summary>
internal sealed class InvoiceRepository(AppDbContext dbContext) : IInvoiceRepository
{
    // Tracked, with the Line items, through the isolation filter: another Provider's Invoice is null, as a missing one.
    public Task<Invoice?> FindAsync(Guid invoiceId, CancellationToken cancellationToken) =>
        dbContext.Invoices.Include(invoice => invoice.Items).SingleOrDefaultAsync(invoice => invoice.Id == invoiceId, cancellationToken);

    public async Task<InvoiceSaveResult> SaveChangesAsync(CancellationToken cancellationToken)
    {
        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
            return InvoiceSaveResult.Saved;
        }
        catch (DbUpdateConcurrencyException)
        {
            // The UPDATE matched no row: the Invoice's Version or LinkToken (both concurrency tokens) changed after the load, or
            // the Invoice was deleted, so another save won. Forget everything tracked, so the next load reads the rows as they are now.
            dbContext.ChangeTracker.Clear();
            return InvoiceSaveResult.ChangedElsewhere;
        }
    }
}