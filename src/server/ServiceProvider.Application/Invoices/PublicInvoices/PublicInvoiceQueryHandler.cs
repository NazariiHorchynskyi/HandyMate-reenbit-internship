namespace ServiceProvider.Application.Invoices.PublicInvoices;

/// <summary>
/// The one place for the answers of the Invoice's Customer link (Story 5.9, Design Note 5.9-T1, section 2), so the document and the
/// version give the same 404 and 410. The checks run in this order, with the clock read once: the shape of the token (no database
/// call), the Invoice by token, Canceled (410, no data), Paid or Rejected (shown whatever the expiry), then a Pending one needs a working link.
/// </summary>
// Stub: the behaviour comes with the next commit.
#pragma warning disable CS9113 // Parameter is unread
public sealed class PublicInvoiceQueryHandler(IPublicInvoiceReader reader, TimeProvider timeProvider)
{
    public Task<PublicInvoiceResult<PublicInvoiceView>> GetDocumentAsync(PublicInvoiceQuery query, CancellationToken cancellationToken) =>
        throw new NotImplementedException();

    public Task<PublicInvoiceResult<PublicInvoiceVersion>> GetVersionAsync(PublicInvoiceQuery query, CancellationToken cancellationToken) =>
        throw new NotImplementedException();
}