namespace ServiceProvider.Application.Invoices.PublicInvoices;

/// <summary>
/// Reads an Invoice by the token of its link, for the Customer who has no account (Story 5.9, Design Note 5.9-T1). There is no
/// current Provider, so this, like the Estimate's reader, is a place that ignores the Provider isolation filter: it starts from the
/// token and returns small models that hold only what the Customer's page needs.
/// </summary>
public interface IPublicInvoiceReader
{
    /// <summary>The Invoice with its Line items, the live Job title and the live company block; null when no Invoice has the token (also a deleted one). The match is exact, also in case.</summary>
    Task<PublicInvoiceRecord?> FindAsync(string token, CancellationToken cancellationToken);

    /// <summary>Only the state the checks and the version poll need; null when no Invoice has the token.</summary>
    Task<PublicInvoiceState?> FindStateAsync(string token, CancellationToken cancellationToken);
}