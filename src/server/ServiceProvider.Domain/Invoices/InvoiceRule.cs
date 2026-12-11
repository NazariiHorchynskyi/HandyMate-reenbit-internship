namespace ServiceProvider.Domain.Invoices;

/// <summary>
/// The Invoice rules a change can break (Story 5.3, Design Note 5.3-T1). The Application handler turns each one into an error
/// code on <c>id</c>.
/// </summary>
public enum InvoiceRule
{
    /// <summary>The Invoice is not Pending (Rejected, Paid or Canceled), so it gets no link.</summary>
    NotPending,

    /// <summary>The Customer already answered the Invoice (Paid or Rejected), so it can't be paid again (Story 5.9, Design Note 5.9-T1).</summary>
    AlreadyAnswered,
}