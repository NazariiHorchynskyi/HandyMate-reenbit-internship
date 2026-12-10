using ServiceProvider.Application.Invoices.ListInvoices;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>Reads the Invoices list rows through <see cref="AppDbContext"/> in one SQL query (Design Note 5.5-T1). Stub: the query is Part 2 of the spec.</summary>
#pragma warning disable CS9113 // The parameter is used by the implementation (Part 2 of the spec); this is the stub.
internal sealed class InvoiceListReader(AppDbContext dbContext) : IInvoiceListReader
#pragma warning restore CS9113
{
    public Task<IReadOnlyList<InvoiceListItem>> ListAsync(CancellationToken cancellationToken) =>
        throw new NotImplementedException("Stub of Story 5.5-T1: the implementation is Part 2 of the spec.");
}