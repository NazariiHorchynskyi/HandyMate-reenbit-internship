using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Providers;
using ServiceProvider.Application.Realtime;
using ServiceProvider.Domain.Invoices;

namespace ServiceProvider.Application.Invoices.UpdateInvoice;

/// <summary>
/// Replaces the Line items of a Pending Invoice of the signed-in Provider (Story 5.7, Design Note 5.7/5.8-T1, section 2), as the
/// Estimate's edit does (<c>UpdateEstimateCommandHandler</c>). The checks run in this order: not found, a stale version (changed
/// elsewhere), not Pending (<c>invoice.not_pending</c> on <c>id</c>), no Line items, too many, every Line item field, then a Taxable
/// Line item with a tax rate of 0 (<c>estimate.tax_rate_required</c>). The tax and the money come from the Provider's current
/// Settings. A lost save is not repeated: the client reads again.
/// </summary>
public sealed class UpdateInvoiceCommandHandler(
    IInvoiceRepository repository,
    IProviderRepository providerRepository,
    IInvoiceReader reader,
    ICurrentProvider currentProvider,
    TimeProvider timeProvider,
    IRealtimePublisher realtime)
{
    /// <summary>The Invoice named in the route.</summary>
    private const string IdField = "id";

    public async Task<UpdateInvoiceResult> HandleAsync(UpdateInvoiceCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        // Every endpoint requires a token with a valid provider_id, so a missing one is a bug, not an expected outcome.
        var providerId = currentProvider.ProviderId
            ?? throw new InvalidOperationException("An Invoice can be edited only by a signed-in Provider.");

        // Through the isolation filter: a missing and another Provider's Invoice give the same answer.
        var invoice = await repository.FindAsync(command.InvoiceId, cancellationToken);
        if (invoice is null)
        {
            return UpdateInvoiceResult.NotFound();
        }

        if (invoice.Version != command.Version)
        {
            return UpdateInvoiceResult.ChangedElsewhere();
        }

        try
        {
            invoice.GuardPending();
        }
        catch (InvoiceRuleException exception) when (exception.Rule == InvoiceRule.NotPending)
        {
            return UpdateInvoiceResult.Invalid([new EstimateError(InvoiceErrorCodes.NotPending, IdField)]);
        }

        var errors = LineItemValidator.ValidateItems(command.Items);
        if (errors.Count > 0)
        {
            return UpdateInvoiceResult.Invalid(errors);
        }

        // The signed-in Provider's own row always exists; only a deleted account could miss it.
        var provider = await providerRepository.FindAsync(providerId, cancellationToken)
            ?? throw new InvalidOperationException("The signed-in Provider was not found.");

        // Only when the item fields are valid; the Domain guards the same rule again behind this check.
        var taxErrors = LineItemValidator.ValidateTaxRate(command.Items!, provider.TaxSettings.Rate);
        if (taxErrors.Count > 0)
        {
            return UpdateInvoiceResult.Invalid(taxErrors);
        }

        invoice.Update(provider, timeProvider.GetUtcNow(), [.. command.Items!.Select(EstimateChange.ToLineItem)]);

        // The Invoice's Version is a concurrency token: a Cancel job or another edit saved since the load makes this save lose.
        var save = await repository.SaveChangesAsync(cancellationToken);
        if (save != InvoiceSaveResult.Saved)
        {
            return UpdateInvoiceResult.ChangedElsewhere();
        }

        // The saved version, sent once after the save (Story 6.7, live updates T1 and T3).
        await realtime.DocumentChangedAsync(RealtimeDocumentChange.Of(invoice, DocumentChange.Edited), cancellationToken);

        // A null read back means another device deleted the Invoice (with its Job) right after the save.
        var saved = await reader.GetAsync(invoice.Id, cancellationToken);
        return saved is null ? UpdateInvoiceResult.NotFound() : UpdateInvoiceResult.Changed(saved);
    }
}