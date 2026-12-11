namespace ServiceProvider.Application.Invoices.ListInvoices;

/// <summary>Port: reads the Invoices list rows (Story 5.5, Design Note 5.5-T1). Implemented in Infrastructure.</summary>
public interface IInvoiceListReader
{
    /// <summary>
    /// Every Invoice of the current Provider (<see cref="Providers.ICurrentProvider"/>), of every status, by the day it was
    /// made, newest first; Invoices of the same day by number, highest first. Another Provider's Invoices are never included.
    /// </summary>
    /// <param name="cancellationToken">Cancels the read.</param>
    Task<IReadOnlyList<InvoiceListItem>> ListAsync(CancellationToken cancellationToken);
}