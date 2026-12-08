using ServiceProvider.Application.Invoices;
using ServiceProvider.Domain.Invoices;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>Finds an Invoice of the signed-in Provider and saves it through <see cref="AppDbContext"/> (Story 5.3, Design Note 5.3-T1).</summary>
internal sealed class InvoiceRepository(AppDbContext dbContext) : IInvoiceRepository
{
    public Task<Invoice?> FindAsync(Guid invoiceId, CancellationToken cancellationToken)
    {
        // A stub until the code commit (Design Note 5.3-T1, tests first).
        _ = dbContext;
        throw new NotImplementedException();
    }

    public Task<InvoiceSaveResult> SaveChangesAsync(CancellationToken cancellationToken) => throw new NotImplementedException();
}