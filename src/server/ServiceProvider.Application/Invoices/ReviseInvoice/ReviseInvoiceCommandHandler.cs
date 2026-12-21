using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Providers;
using ServiceProvider.Application.Realtime;
using ServiceProvider.Domain.Invoices;

namespace ServiceProvider.Application.Invoices.ReviseInvoice;

/// <summary>
/// Revises a Rejected Invoice of the signed-in Provider (Story 5.11, Design Note 5.10/5.11-T1, decision 3), as
/// <c>UpdateInvoiceCommandHandler</c> edits a Pending one. The checks run in this order: not found, a stale version (changed
/// elsewhere), not Rejected (<c>invoice.not_revisable</c> on <c>id</c>), then the Line items and the tax rate of an edit. The tax
/// and the money come from the Provider's current Settings. A lost save is not repeated: the client reads again.
/// </summary>
public sealed class ReviseInvoiceCommandHandler(
    IInvoiceRepository repository,
    IProviderRepository providerRepository,
    IInvoiceReader reader,
    ICurrentProvider currentProvider,
    TimeProvider timeProvider,
    IRealtimePublisher realtime)
{
    /// <summary>The Invoice named in the route.</summary>
    private const string IdField = "id";

    public async Task<ReviseInvoiceResult> HandleAsync(ReviseInvoiceCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        // Every endpoint requires a token with a valid provider_id, so a missing one is a bug, not an expected outcome.
        var providerId = currentProvider.ProviderId
            ?? throw new InvalidOperationException("An Invoice can be revised only by a signed-in Provider.");

        // Through the isolation filter: a missing and another Provider's Invoice give the same answer.
        var invoice = await repository.FindAsync(command.InvoiceId, cancellationToken);
        if (invoice is null)
        {
            return ReviseInvoiceResult.NotFound();
        }

        // Before the status, as the edit and the Estimate's revise: an answer or a Cancel raised the version, so the screen reloads first.
        if (invoice.Version != command.Version)
        {
            return ReviseInvoiceResult.ChangedElsewhere();
        }

        try
        {
            invoice.GuardRevisable();
        }
        catch (InvoiceRuleException exception) when (exception.Rule == InvoiceRule.NotRevisable)
        {
            return ReviseInvoiceResult.Invalid([new EstimateError(InvoiceErrorCodes.NotRevisable, IdField)]);
        }

        var errors = LineItemValidator.ValidateItems(command.Items);
        if (errors.Count > 0)
        {
            return ReviseInvoiceResult.Invalid(errors);
        }

        // The signed-in Provider's own row always exists; only a deleted account could miss it.
        var provider = await providerRepository.FindAsync(providerId, cancellationToken)
            ?? throw new InvalidOperationException("The signed-in Provider was not found.");

        // Only when the item fields are valid; the Domain guards the same rule again behind this check.
        var taxErrors = LineItemValidator.ValidateTaxRate(command.Items!, provider.TaxSettings.Rate);
        if (taxErrors.Count > 0)
        {
            return ReviseInvoiceResult.Invalid(taxErrors);
        }

        invoice.Revise(provider, timeProvider.GetUtcNow(), [.. command.Items!.Select(EstimateChange.ToLineItem)]);

        // The Invoice's Version is a concurrency token: a Cancel job or another save since the load makes this save lose.
        var save = await repository.SaveChangesAsync(cancellationToken);
        if (save != InvoiceSaveResult.Saved)
        {
            return ReviseInvoiceResult.ChangedElsewhere();
        }

        // The saved version, sent once after the save (Story 6.7, live updates T1 and T3).
        await realtime.DocumentChangedAsync(RealtimeDocumentChange.Of(invoice, DocumentChange.Revised), cancellationToken);

        // A null read back means another device deleted the Invoice (with its Job) right after the save.
        var saved = await reader.GetAsync(invoice.Id, cancellationToken);
        return saved is null ? ReviseInvoiceResult.NotFound() : ReviseInvoiceResult.Changed(saved);
    }
}