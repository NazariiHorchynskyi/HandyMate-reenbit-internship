using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Invoices.PublicInvoices.PayInvoice;

// A stub until the payment is implemented: the dependencies are not read yet.
#pragma warning disable CS9113
/// <summary>
/// The Customer pays an Invoice from the link (Story 5.9, Design Note 5.9-T1, section 2), the twin of
/// <c>AnswerEstimateCommandHandler</c>. The checks run in this order, with the clock read once: the token shape, the lookup,
/// Canceled, already answered (Paid or Rejected, whatever the version and the link time), a Pending one needs a working link, a stale
/// version. Then one save: <see cref="Invoice.Pay"/>, <see cref="Job.Complete"/> and the event.
/// </summary>
public sealed class PayInvoiceCommandHandler(IPublicInvoiceRepository repository, IPublicInvoiceReader reader, TimeProvider timeProvider)
{
    /// <summary>How many times the payment is tried when another save got in between, as the Estimate's answer.</summary>
    public const int MaxSaveAttempts = 3;

    public Task<PayInvoiceResult> HandleAsync(PayInvoiceCommand command, CancellationToken cancellationToken)
    {
        throw new NotImplementedException();
    }
}