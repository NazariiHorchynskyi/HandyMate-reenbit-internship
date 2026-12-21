using ServiceProvider.Application.Realtime;
using ServiceProvider.Domain.Invoices;

namespace ServiceProvider.Application.Invoices.DeleteInvoice;

/// <summary>
/// Deletes a Pending Invoice of the signed-in Provider with its Line items, for good (Story 5.8, Design Note 5.7/5.8-T1, section
/// 2), as the Estimate's delete does (<c>DeleteEstimateCommandHandler</c>). The order is: not found, a stale version (changed
/// elsewhere), not Pending (<c>invoice.not_pending</c> on <c>id</c>); one save deletes the Invoice and its Line items; a save that
/// lost a race is Deleted when the Invoice is gone by then, else changed elsewhere. The Provider's last Invoice number is not
/// touched, so a number is never used again. The Job is not loaded: it reads its Invoice live, so it then has none, and the
/// Estimate's lock (<c>estimate.invoiced</c>) lets go by itself.
/// </summary>
public sealed class DeleteInvoiceCommandHandler(IInvoiceRepository repository, IRealtimePublisher realtime)
{
    /// <summary>The Invoice named in the route.</summary>
    private const string IdField = "id";

    public async Task<DeleteInvoiceResult> HandleAsync(DeleteInvoiceCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        // Through the isolation filter: a missing, an already deleted and another Provider's Invoice give the same answer.
        var invoice = await repository.FindAsync(command.InvoiceId, cancellationToken);
        if (invoice is null)
        {
            return DeleteInvoiceResult.NotFound();
        }

        if (invoice.Version != command.Version)
        {
            return DeleteInvoiceResult.ChangedElsewhere();
        }

        try
        {
            invoice.GuardPending();
        }
        catch (InvoiceRuleException exception) when (exception.Rule == InvoiceRule.NotPending)
        {
            return DeleteInvoiceResult.Invalid([new InvoiceError(InvoiceErrorCodes.NotPending, IdField)]);
        }

        repository.Remove(invoice);

        // The DELETE keeps the Version and the LinkToken of the load: a change on another device between the load and this save is caught.
        if (await repository.SaveChangesAsync(cancellationToken) == InvoiceSaveResult.Saved)
        {
            // Only this save sends; a lost save that finds the Invoice gone sends nothing: the winner sent it (Story 6.7).
            await realtime.DocumentChangedAsync(
                RealtimeDocumentChange.Deleted(RealtimeDocumentKind.Invoice, invoice.Id, invoice.JobId, invoice.ProviderId), cancellationToken);
            return DeleteInvoiceResult.Deleted();
        }

        // The save lost a race (the tracked entities are forgotten): when the Invoice is gone, the goal is met.
        return await repository.FindAsync(command.InvoiceId, cancellationToken) is null
            ? DeleteInvoiceResult.Deleted()
            : DeleteInvoiceResult.ChangedElsewhere();
    }
}