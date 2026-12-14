namespace ServiceProvider.Application.Invoices.PublicInvoices.RejectInvoice;

/// <summary>The Customer rejects an Invoice from the link, with a comment (Story 5.10, Design Note 5.10/5.11-T1).</summary>
/// <param name="Token">The token from the link, as sent: it is never logged.</param>
/// <param name="Version">The <see cref="Domain.Invoices.Invoice.Version"/> the Customer's page read.</param>
/// <param name="Comment">The comment as typed: required, up to 1,000 characters after trimming.</param>
public sealed record RejectInvoiceCommand(string Token, int Version, string? Comment);