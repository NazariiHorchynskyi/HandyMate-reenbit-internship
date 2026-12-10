namespace ServiceProvider.Domain.Invoices;

/// <summary>
/// The Invoice rules a change can break (Story 5.3, Design Note 5.3-T1). The Application handler turns each one into an error
/// code on <c>id</c>.
/// </summary>
public enum InvoiceRule
{
    /// <summary>The Invoice is not Pending (Rejected, Paid or Canceled), so it gets no link.</summary>
    NotPending,
}