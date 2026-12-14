using ServiceProvider.Application.Providers;

namespace ServiceProvider.Application.Invoices.ReviseInvoice;

/// <summary>
/// Revises a Rejected Invoice of the signed-in Provider (Story 5.11, Design Note 5.10/5.11-T1, decision 3), as
/// <c>UpdateInvoiceCommandHandler</c> edits a Pending one. The checks run in this order: not found, a stale version (changed
/// elsewhere), not Rejected (<c>invoice.not_revisable</c> on <c>id</c>), then the Line items and the tax rate of an edit. The tax
/// and the money come from the Provider's current Settings. A lost save is not repeated: the client reads again.
/// </summary>
public sealed class ReviseInvoiceCommandHandler
{
    public ReviseInvoiceCommandHandler(
        IInvoiceRepository repository,
        IProviderRepository providerRepository,
        IInvoiceReader reader,
        ICurrentProvider currentProvider,
        TimeProvider timeProvider)
    {
        ArgumentNullException.ThrowIfNull(repository);
        ArgumentNullException.ThrowIfNull(providerRepository);
        ArgumentNullException.ThrowIfNull(reader);
        ArgumentNullException.ThrowIfNull(currentProvider);
        ArgumentNullException.ThrowIfNull(timeProvider);
    }

    public Task<ReviseInvoiceResult> HandleAsync(ReviseInvoiceCommand command, CancellationToken cancellationToken) =>
        throw new NotImplementedException("Story 5.11: ReviseInvoiceCommandHandler.");
}