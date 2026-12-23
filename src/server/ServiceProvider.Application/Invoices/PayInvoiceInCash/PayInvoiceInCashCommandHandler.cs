using ServiceProvider.Application.Customers;
using ServiceProvider.Application.Jobs;
using ServiceProvider.Application.Providers.GetProvider;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Invoices.PayInvoiceInCash;

/// <summary>
/// Paid in cash by the signed-in Provider (Story 5.9, Design Note 5.9-T1, decision 20): the same Paid step as the Customer's Pay,
/// started by the Provider. The checks run in this order: not found (another Provider's too), not Pending (<c>invoice.not_pending</c>
/// on <c>id</c>), a stale version. Then one save of <see cref="Invoice.PayInCash"/> and <see cref="Job.Complete"/> with the same day,
/// the Invoice keeping the current Job and Customer details (BUG-054), with no event and no email. A lost save is changed elsewhere with no repeat (a Customer's Pay that won, or an edit).
/// </summary>
public sealed class PayInvoiceInCashCommandHandler(
    IInvoiceRepository repository,
    IJobRepository jobRepository,
    ICustomerRepository customerRepository,
    IProviderReader providerReader,
    IInvoiceReader reader,
    TimeProvider timeProvider)
{
    /// <summary>The Invoice named in the route.</summary>
    private const string IdField = "id";

    public async Task<PayInvoiceInCashResult> HandleAsync(PayInvoiceInCashCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        // Through the isolation filter: a missing and another Provider's Invoice give the same answer.
        var invoice = await repository.FindAsync(command.InvoiceId, cancellationToken);
        if (invoice is null)
        {
            return PayInvoiceInCashResult.NotFound();
        }

        // Before the version: a Paid, Rejected or Canceled Invoice is refused whatever version the screen holds.
        if (invoice.Status != InvoiceStatus.Pending)
        {
            return PayInvoiceInCashResult.Invalid([new InvoiceError(InvoiceErrorCodes.NotPending, IdField)]);
        }

        if (command.Version != invoice.Version)
        {
            return PayInvoiceInCashResult.ChangedElsewhere();
        }

        var job = await jobRepository.FindToCompleteAsync(invoice.JobId, cancellationToken);
        if (job is null)
        {
            return PayInvoiceInCashResult.NotFound();
        }

        // A Pending Invoice has an Active Job (a Canceled Job cancels it, a Completed one is Paid): anything else is a race.
        if (job.Status != JobStatus.Active)
        {
            return PayInvoiceInCashResult.ChangedElsewhere();
        }

        var timeZoneId = await providerReader.FindTimeZoneAsync(invoice.ProviderId, cancellationToken)
            ?? throw new InvalidOperationException("The Provider of the Invoice was not found.");

        // A Customer with a Job is never deleted, so a miss is a race with the delete of the Job itself: read again.
        var customer = await customerRepository.FindAsync(job.CustomerId, cancellationToken);
        if (customer is null)
        {
            return PayInvoiceInCashResult.ChangedElsewhere();
        }

        // The clock is read once: the day of the Invoice, of the Job and the read back use the same moment.
        var utcNow = timeProvider.GetUtcNow();
        invoice.PayInCash(utcNow, timeZoneId, DocumentDetails.Of(job, customer));
        job.Complete(invoice.PaidOn!.Value);

        if (await repository.SaveChangesAsync(cancellationToken) != InvoiceSaveResult.Saved)
        {
            return PayInvoiceInCashResult.ChangedElsewhere();
        }

        // A null read back means another device deleted the Invoice (with its Job) right after the save.
        var saved = await reader.GetAsync(invoice.Id, utcNow, cancellationToken);
        return saved is null ? PayInvoiceInCashResult.NotFound() : PayInvoiceInCashResult.Paid(saved);
    }
}