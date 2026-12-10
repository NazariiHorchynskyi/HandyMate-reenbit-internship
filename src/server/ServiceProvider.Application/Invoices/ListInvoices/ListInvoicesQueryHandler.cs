using ServiceProvider.Application.Providers;

namespace ServiceProvider.Application.Invoices.ListInvoices;

/// <summary>Lists every Invoice of the signed-in Provider (Story 5.5, Design Note 5.5-T1). Nothing is logged: the rows are personal data.</summary>
#pragma warning disable CS9113 // Parameters are used by the implementation (Part 2 of the spec); this is the stub.
public sealed class ListInvoicesQueryHandler(IInvoiceListReader reader, ICurrentProvider currentProvider)
#pragma warning restore CS9113
{
    /// <returns>The rows, by the day made, newest first; Invoices of the same day by number, highest first (empty when there are none).</returns>
    public Task<IReadOnlyList<InvoiceListItem>> HandleAsync(ListInvoicesQuery query, CancellationToken cancellationToken) =>
        throw new NotImplementedException("Stub of Story 5.5-T1: the implementation is Part 2 of the spec.");
}