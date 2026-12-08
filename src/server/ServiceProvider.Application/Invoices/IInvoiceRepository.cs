using ServiceProvider.Domain.Invoices;

namespace ServiceProvider.Application.Invoices;

/// <summary>Finds an Invoice of the signed-in Provider (with its Line items) and saves it (Story 5.3, Design Note 5.3-T1).</summary>
public interface IInvoiceRepository
{
    /// <summary>The Invoice with its Line items, tracked, through the isolation filter; null when missing or another Provider's.</summary>
    Task<Invoice?> FindAsync(Guid invoiceId, CancellationToken cancellationToken);

    /// <summary>
    /// Saves everything tracked. On <see cref="InvoiceSaveResult.ChangedElsewhere"/> (the Invoice's version or link token changed
    /// after it was loaded) nothing is saved and every tracked entity is forgotten, so the next load reads the rows as they are now.
    /// </summary>
    Task<InvoiceSaveResult> SaveChangesAsync(CancellationToken cancellationToken);
}

public enum InvoiceSaveResult
{
    Saved,

    /// <summary>The Invoice's version or link token changed after it was loaded, or it was deleted: another save won.</summary>
    ChangedElsewhere,
}