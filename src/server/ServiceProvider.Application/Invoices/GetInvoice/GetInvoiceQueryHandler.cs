namespace ServiceProvider.Application.Invoices.GetInvoice;

public sealed class GetInvoiceQueryHandler(IInvoiceReader reader)
{
    /// <returns>The Invoice; null when it is missing or another Provider's, which the answer never tells apart.</returns>
    public Task<InvoiceDetails?> HandleAsync(GetInvoiceQuery query, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(query);

        return reader.GetAsync(query.InvoiceId, cancellationToken);
    }
}