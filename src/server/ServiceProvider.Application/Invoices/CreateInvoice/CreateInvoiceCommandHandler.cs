using ServiceProvider.Application.Customers;
using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Jobs;
using ServiceProvider.Application.Providers;
using ServiceProvider.Application.Realtime;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Invoices.CreateInvoice;

/// <summary>
/// Makes the Pending Invoice of a Job directly, with no Estimate (Story 5.2, Design Note 5.2-T1, section 2). The checks run in
/// this order: the Job is missing or another Provider's (not found), Canceled (<c>job.locked</c>), Completed
/// (<c>job.completed_locked</c>), has an Estimate of any status (<c>invoice.estimate_exists</c>), already has an Invoice
/// (<c>409 invoice.already_exists</c>), no Line items, more than <see cref="EstimateRules.MaxItems"/> (alone), then every Line item
/// field at once, then a Taxable Line item with a tax rate of 0 (<c>estimate.tax_rate_required</c>). All are field errors on
/// <c>jobId</c> or <c>items</c>. Every check runs before the number is taken, and a refused or failed save uses none. A lost
/// save is not repeated: the Job is read again to tell an Estimate or an Invoice that won from a plain conflict.
/// </summary>
public sealed class CreateInvoiceCommandHandler(
    IJobRepository jobRepository,
    IInvoiceRepository repository,
    ICustomerRepository customerRepository,
    IProviderRepository providerRepository,
    IInvoiceReader reader,
    ICurrentProvider currentProvider,
    TimeProvider timeProvider,
    IRealtimePublisher realtime)
{
    public async Task<CreateInvoiceResult> HandleAsync(CreateInvoiceCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        // Every endpoint requires a token with a valid provider_id, so a missing one is a bug, not an expected outcome.
        var providerId = currentProvider.ProviderId
            ?? throw new InvalidOperationException("An Invoice can be made only by a signed-in Provider.");

        // The signed-in Provider's own row always exists; only a deleted account could miss it.
        var provider = await providerRepository.FindAsync(providerId, cancellationToken)
            ?? throw new InvalidOperationException("The signed-in Provider was not found.");

        // Through the isolation filter, with the Job's Estimate and Invoice: a missing and another Provider's Job give the same answer.
        var job = await jobRepository.FindAsync(command.JobId, cancellationToken);
        if (job is null)
        {
            return CreateInvoiceResult.NotFound();
        }

        if (CheckJob(job) is { } refused)
        {
            return refused;
        }

        var errors = LineItemValidator.ValidateItems(command.Items);
        if (errors.Count > 0)
        {
            return CreateInvoiceResult.Invalid(errors);
        }

        // Only when the item fields are valid; the Domain guards the same rule again behind this check.
        var taxErrors = LineItemValidator.ValidateTaxRate(command.Items!, provider.TaxSettings.Rate);
        if (taxErrors.Count > 0)
        {
            return CreateInvoiceResult.Invalid(taxErrors);
        }

        // A Job's Customer always exists (a Customer is never deleted).
        var customer = await customerRepository.FindAsync(job.CustomerId, cancellationToken)
            ?? throw new InvalidOperationException("The Customer of a Job was not found.");

        var invoice = Invoice.Create(
            provider,
            job,
            customer,
            timeProvider.GetUtcNow(),
            [.. command.Items!.Select(EstimateChange.ToLineItem)]);
        repository.Add(invoice);

        // The save also checks the Job's Version without raising it: a Job canceled, completed or edited meanwhile refuses it (decision H).
        jobRepository.GuardVersion(job);

        // The Invoice, its Line items and the Provider's new number are saved together: a failed save does not use the number.
        switch (await repository.SaveChangesAsync(cancellationToken))
        {
            case InvoiceSaveResult.Saved:
                // A saved Invoice is announced once, before the read back (live updates T3): the Provider's other screens read it.
                await realtime.DocumentChangedAsync(RealtimeDocumentChange.Of(invoice, DocumentChange.Created), cancellationToken);

                // The answer is the saved Invoice read back, as for GET /api/invoices/{id}.
                return CreateInvoiceResult.Created(
                    await reader.GetAsync(invoice.Id, cancellationToken)
                    ?? throw new InvalidOperationException("An Invoice that was just saved could not be read back."));
            case InvoiceSaveResult.AlreadyExists:
                return CreateInvoiceResult.AlreadyExists();
            case InvoiceSaveResult.ChangedElsewhere:
                return await ExplainLostSaveAsync(command.JobId, cancellationToken);
            default:
                throw new InvalidOperationException("Unknown invoice save result.");
        }
    }

    // A failed save forgot what was tracked, so this reads the Job as it is now and runs the same checks in the same order: gone,
    // then the Job checks (Canceled or Completed: the Job changed after it was read, decision H; an Estimate made on another
    // device or an Invoice that won the race); otherwise a plain conflict. No repeat: the client reads again.
    private async Task<CreateInvoiceResult> ExplainLostSaveAsync(Guid jobId, CancellationToken cancellationToken)
    {
        var job = await jobRepository.FindAsync(jobId, cancellationToken);

        return job is null
            ? CreateInvoiceResult.NotFound()
            : CheckJob(job) ?? CreateInvoiceResult.ChangedElsewhere();
    }

    // The checks of the Job in their one order, before the Line items and again after a lost save: null when an Invoice can be made.
    private static CreateInvoiceResult? CheckJob(Job job)
    {
        if (job.Status == JobStatus.Canceled)
        {
            return Refused(JobErrorCodes.JobLocked);
        }

        if (job.Status == JobStatus.Completed)
        {
            return Refused(JobErrorCodes.CompletedLocked);
        }

        if (job.Estimate is not null)
        {
            return Refused(InvoiceErrorCodes.EstimateExists);
        }

        return job.Invoice is not null ? CreateInvoiceResult.AlreadyExists() : null;
    }

    private static CreateInvoiceResult Refused(string code) =>
        CreateInvoiceResult.Invalid([new EstimateError(code, LineItemValidator.JobIdField)]);
}