namespace ServiceProvider.Domain.Invoices;

/// <summary>What happened to an Invoice that an <see cref="InvoiceEvent"/> records (Story 5.9, Design Note 5.9-T1, decision 13).</summary>
public enum InvoiceEventType
{
    /// <summary>The Customer paid the Invoice from the link (Story 5.9).</summary>
    InvoicePaid,
}