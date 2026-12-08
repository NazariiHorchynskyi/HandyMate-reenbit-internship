namespace ServiceProvider.Application.Invoices;

/// <summary>The Invoice error codes the Api publishes (Design Note 5.3-T1).</summary>
public static class InvoiceErrorCodes
{
    /// <summary>Generate link of an Invoice that is not Pending (Rejected, Paid or Canceled), on <c>id</c> (Design Note 5.3-T1).</summary>
    public const string NotPending = "invoice.not_pending";
}