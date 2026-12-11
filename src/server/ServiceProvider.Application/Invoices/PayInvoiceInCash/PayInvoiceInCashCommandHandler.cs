using ServiceProvider.Domain.Invoices;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Invoices.PayInvoiceInCash;

// A stub until the payment is implemented: the dependencies are not read yet.
#pragma warning disable CS9113
/// <summary>
/// Paid in cash by the signed-in Provider (Story 5.9, Design Note 5.9-T1, decision 20): the same Paid step as the Customer's Pay,
/// started by the Provider. The checks run in this order: not found (another Provider's too), not Pending (<c>invoice.not_pending</c>
/// on <c>id</c>), a stale version. Then one save of <see cref="Invoice.PayInCash"/> and <see cref="Job.Complete"/> with the same day,
/// with no event and no email. A lost save is changed elsewhere with no repeat (a Customer's Pay that won, or an edit).
/// </summary>
public sealed class PayInvoiceInCashCommandHandler(IInvoiceRepository repository, IInvoiceReader reader, TimeProvider timeProvider)
{
    public Task<PayInvoiceInCashResult> HandleAsync(PayInvoiceInCashCommand command, CancellationToken cancellationToken)
    {
        throw new NotImplementedException();
    }
}