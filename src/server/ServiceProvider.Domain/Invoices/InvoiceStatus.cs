namespace ServiceProvider.Domain.Invoices;

// The summary stays on one line on purpose: a line break in it reaches openapi.json as \r\n on Windows and \n on Linux, so the committed file would never match the CI build.
/// <summary>The status of an Invoice (Epic 5, Design Note 5.1-T1): a new one is Pending; Rejected, Paid and Canceled come with later stories.</summary>
public enum InvoiceStatus
{
    /// <summary>Waiting for payment; every new Invoice starts here (Story 5.1).</summary>
    Pending,

    /// <summary>The Customer rejected it from the link (Story 5.11).</summary>
    Rejected,

    /// <summary>Paid online or in cash (Stories 5.10 and 8.9).</summary>
    Paid,

    /// <summary>Its Job was canceled (Story 5.4).</summary>
    Canceled,
}