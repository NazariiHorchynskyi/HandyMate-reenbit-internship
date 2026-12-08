namespace ServiceProvider.Application.Invoices.GenerateInvoiceLink;

/// <summary>
/// Generate link for a Pending Invoice of the signed-in Provider (Story 5.3, Design Note 5.3-T1, section 2), as the Estimate's
/// (4.6-T1): not found, not Pending (<c>invoice.not_pending</c> on <c>id</c>), then <c>Invoice.GenerateLink</c>; one save only
/// when something changed. A save that lost a race reads the Invoice again: a working link is the answer (a double tap),
/// otherwise changed elsewhere. The clock is read once, for the Domain and every read of the answer.
/// </summary>
public sealed class GenerateInvoiceLinkCommandHandler(
    IInvoiceRepository repository,
    IInvoiceReader reader,
    TimeProvider timeProvider)
{
    public Task<GenerateInvoiceLinkResult> HandleAsync(GenerateInvoiceLinkCommand command, CancellationToken cancellationToken)
    {
        // A stub until the code commit (Design Note 5.3-T1, tests first).
        _ = (repository, reader, timeProvider);
        throw new NotImplementedException();
    }
}