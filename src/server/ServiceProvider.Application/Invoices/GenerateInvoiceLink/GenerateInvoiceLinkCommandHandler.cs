using ServiceProvider.Application.Realtime;
using ServiceProvider.Domain.Invoices;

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
    TimeProvider timeProvider,
    IRealtimePublisher realtime)
{
    /// <summary>The Invoice named in the route.</summary>
    private const string IdField = "id";

    public async Task<GenerateInvoiceLinkResult> HandleAsync(GenerateInvoiceLinkCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        // Through the isolation filter: a missing and another Provider's Invoice give the same answer.
        var invoice = await repository.FindAsync(command.InvoiceId, cancellationToken);
        if (invoice is null)
        {
            return GenerateInvoiceLinkResult.NotFound();
        }

        var utcNow = timeProvider.GetUtcNow();
        bool changed;
        try
        {
            changed = invoice.GenerateLink(utcNow);
        }
        catch (InvoiceRuleException exception) when (exception.Rule == InvoiceRule.NotPending)
        {
            return GenerateInvoiceLinkResult.Invalid([new InvoiceError(InvoiceErrorCodes.NotPending, IdField)]);
        }

        if (!changed)
        {
            // The link already works: nothing to save, the answer is the Invoice as it is.
            return ToResult(await reader.GetAsync(invoice.Id, utcNow, cancellationToken));
        }

        var save = await repository.SaveChangesAsync(cancellationToken);
        if (save == InvoiceSaveResult.Saved)
        {
            // Only a saved link is announced, before the read back (live updates T3, decision 7): the version stays, so no Customer
            // page hears of it.
            await realtime.DocumentChangedAsync(RealtimeDocumentChange.Of(invoice, DocumentChange.LinkGenerated), cancellationToken);
        }

        return save switch
        {
            InvoiceSaveResult.Saved => ToResult(await reader.GetAsync(invoice.Id, utcNow, cancellationToken)),
            // A double tap: the other request saved its token first. Its working link is the answer; anything else is a real race.
            InvoiceSaveResult.ChangedElsewhere => await ReadAfterLostSaveAsync(invoice.Id, utcNow, cancellationToken),
            _ => throw new InvalidOperationException($"Unknown {nameof(InvoiceSaveResult)}: {save}."),
        };
    }

    private async Task<GenerateInvoiceLinkResult> ReadAfterLostSaveAsync(Guid invoiceId, DateTimeOffset utcNow, CancellationToken cancellationToken)
    {
        var current = await reader.GetAsync(invoiceId, utcNow, cancellationToken);
        if (current is null)
        {
            return GenerateInvoiceLinkResult.NotFound();
        }

        // No repeat: the client reads again, as for every other change.
        return current.Status == InvoiceStatus.Pending && current.Link is not null
            ? GenerateInvoiceLinkResult.Generated(current)
            : GenerateInvoiceLinkResult.ChangedElsewhere();
    }

    // A null read back means another device deleted the Invoice (with its Job) right after the load or the save.
    private static GenerateInvoiceLinkResult ToResult(InvoiceDetails? invoice) =>
        invoice is null ? GenerateInvoiceLinkResult.NotFound() : GenerateInvoiceLinkResult.Generated(invoice);
}