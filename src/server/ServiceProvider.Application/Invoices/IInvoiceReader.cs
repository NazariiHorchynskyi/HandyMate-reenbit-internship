namespace ServiceProvider.Application.Invoices;

/// <summary>Reads the signed-in Provider's Invoices through the isolation filter (Design Note 5.1-T1).</summary>
public interface IInvoiceReader
{
    /// <summary>The Invoice with its Line items by Position; null when it is missing or another Provider's.</summary>
    Task<InvoiceDetails?> GetAsync(Guid invoiceId, CancellationToken cancellationToken);
}