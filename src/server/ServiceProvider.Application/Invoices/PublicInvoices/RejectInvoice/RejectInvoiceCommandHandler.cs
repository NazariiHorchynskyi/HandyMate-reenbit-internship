namespace ServiceProvider.Application.Invoices.PublicInvoices.RejectInvoice;

/// <summary>
/// The Customer rejects an Invoice from the link (Story 5.10, Design Note 5.10/5.11-T1, section 2), the twin of
/// <c>PayInvoiceCommandHandler</c> without the Job. The checks run in this order, with the clock read once: the token shape, the
/// lookup, Canceled, already answered (Paid or Rejected, whatever the version and the link time), a Pending one needs a working
/// link, a stale version, and last the comment. Then one save: <c>Invoice.Reject</c> and the event.
/// </summary>
public sealed class RejectInvoiceCommandHandler
{
    /// <summary>How many times the rejection is tried when another save got in between, as the payment.</summary>
    public const int MaxSaveAttempts = 3;

    public RejectInvoiceCommandHandler(IPublicInvoiceRepository repository, IPublicInvoiceReader reader, TimeProvider timeProvider)
    {
        ArgumentNullException.ThrowIfNull(repository);
        ArgumentNullException.ThrowIfNull(reader);
        ArgumentNullException.ThrowIfNull(timeProvider);
    }

    public Task<RejectInvoiceResult> HandleAsync(RejectInvoiceCommand command, CancellationToken cancellationToken) =>
        throw new NotImplementedException("Story 5.10: RejectInvoiceCommandHandler.");
}