namespace ServiceProvider.Domain.Invoices;

/// <summary>What happened to an Invoice that an <see cref="InvoiceEvent"/> records (Story 5.9, Design Note 5.9-T1, decision 13).</summary>
public enum InvoiceEventType
{
    /// <summary>The Customer paid the Invoice from the link (Story 5.9).</summary>
    InvoicePaid,

    /// <summary>The Customer rejected the Invoice from the link, with a comment (Story 5.10, Design Note 5.10/5.11-T1).</summary>
    InvoiceRejected,
}