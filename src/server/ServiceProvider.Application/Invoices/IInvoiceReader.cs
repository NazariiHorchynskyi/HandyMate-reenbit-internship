namespace ServiceProvider.Application.Invoices;

/// <summary>Reads the signed-in Provider's Invoices through the isolation filter (Design Note 5.1-T1).</summary>
public interface IInvoiceReader
{
    /// <summary>The Invoice with its Line items by Position and its link decided by the clock; null when it is missing or another Provider's.</summary>
    Task<InvoiceDetails?> GetAsync(Guid invoiceId, CancellationToken cancellationToken);

    /// <summary>
    /// The same read, with <see cref="InvoiceDetails.Link"/> decided at <paramref name="asOf"/> instead of a new clock reading:
    /// Generate link reads the clock once and answers from that one moment (Design Note 5.3-T1).
    /// </summary>
    Task<InvoiceDetails?> GetAsync(Guid invoiceId, DateTimeOffset asOf, CancellationToken cancellationToken);
}