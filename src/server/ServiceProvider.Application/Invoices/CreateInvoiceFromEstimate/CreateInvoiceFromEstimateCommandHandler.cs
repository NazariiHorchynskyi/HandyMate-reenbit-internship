using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Invoices.CreateInvoice;
using ServiceProvider.Application.Jobs;
using ServiceProvider.Application.Providers;
using ServiceProvider.Application.Realtime;
using ServiceProvider.Domain.Estimates;
using ServiceProvider.Domain.Invoices;
using ServiceProvider.Domain.Jobs;

namespace ServiceProvider.Application.Invoices.CreateInvoiceFromEstimate;

/// <summary>
/// Add again (Story 5.8, Design Note 5.7/5.8-T1, section 2): makes the Pending Invoice of a Job whose Invoice was deleted, at once,
/// from its approved Estimate (<see cref="Invoice.CreateFromEstimate"/>: the Estimate's items, tax and money, the Provider's next
/// number, today). The checks run in this order, on <c>jobId</c>: the Job is missing or another Provider's (not found), Canceled
/// (<c>job.locked</c>), Completed (<c>job.completed_locked</c>), already has an Invoice (<c>409 invoice.already_exists</c>, as the
/// direct create: decided by the developer, a deviation from the card), has no Estimate or one that is not Approved
/// (<c>invoice.estimate_not_approved</c>). Every check runs before the number is taken, and a refused or failed save uses none. A
/// lost save is not repeated: the Job is read again, so the second of two parallel calls is <c>409 invoice.already_exists</c>.
/// The Estimate stays Approved.
/// </summary>
public sealed class CreateInvoiceFromEstimateCommandHandler(
    IJobRepository jobRepository,
    IInvoiceRepository repository,
    IProviderRepository providerRepository,
    IInvoiceReader reader,
    ICurrentProvider currentProvider,
    TimeProvider timeProvider,
    IRealtimePublisher realtime)
{
    public async Task<CreateInvoiceResult> HandleAsync(CreateInvoiceFromEstimateCommand command, CancellationToken cancellationToken)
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

        var invoice = Invoice.CreateFromEstimate(provider, job, job.Estimate!, timeProvider.GetUtcNow());
        repository.Add(invoice);

        // The save also checks the Job's Version without raising it: a Job canceled, completed or edited meanwhile refuses it.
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

    // A failed save forgot what was tracked, so this reads the Job as it is now and runs the same checks in the same order;
    // otherwise a plain conflict. No repeat: the client reads again.
    private async Task<CreateInvoiceResult> ExplainLostSaveAsync(Guid jobId, CancellationToken cancellationToken)
    {
        var job = await jobRepository.FindAsync(jobId, cancellationToken);

        return job is null
            ? CreateInvoiceResult.NotFound()
            : CheckJob(job) ?? CreateInvoiceResult.ChangedElsewhere();
    }

    // The checks of the Job in their one order, first and again after a lost save: null when the Invoice can be made again.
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

        if (job.Invoice is not null)
        {
            return CreateInvoiceResult.AlreadyExists();
        }

        return job.Estimate is { Status: EstimateStatus.Approved } ? null : Refused(InvoiceErrorCodes.EstimateNotApproved);
    }

    private static CreateInvoiceResult Refused(string code) =>
        CreateInvoiceResult.Invalid([new EstimateError(code, LineItemValidator.JobIdField)]);
}