using ServiceProvider.Application.Providers;

namespace ServiceProvider.Application.Invoices.ListInvoices;

/// <summary>Lists every Invoice of the signed-in Provider (Story 5.5, Design Note 5.5-T1). Nothing is logged: the rows are personal data.</summary>
public sealed class ListInvoicesQueryHandler(IInvoiceListReader reader, ICurrentProvider currentProvider)
{
    /// <returns>The rows, by the day made, newest first; Invoices of the same day by number, highest first (empty when there are none).</returns>
    public async Task<IReadOnlyList<InvoiceListItem>> HandleAsync(ListInvoicesQuery query, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(query);

        // Every endpoint requires a token with a valid provider_id, so a missing one is a bug, not an expected outcome.
        _ = currentProvider.ProviderId
            ?? throw new InvalidOperationException("Invoices can be listed only by a signed-in Provider.");

        return await reader.ListAsync(cancellationToken);
    }
}