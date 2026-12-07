using ServiceProvider.Application.Invoices;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>Reads an Invoice with its Line items by Position through the isolation filter (Story 5.1, Design Note 5.1-T1).</summary>
internal sealed class InvoiceReader(AppDbContext dbContext) : IInvoiceReader
{
    public Task<InvoiceDetails?> GetAsync(Guid invoiceId, CancellationToken cancellationToken)
    {
        _ = dbContext;
        throw new NotImplementedException($"5.1-T1: {invoiceId}");
    }
}