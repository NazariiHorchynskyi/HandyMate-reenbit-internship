namespace ServiceProvider.Application.Invoices.PublicInvoices.PayInvoice;

/// <summary>The Customer pays an Invoice from the link (Story 5.9, Design Note 5.9-T1).</summary>
/// <param name="Token">The token from the link, as sent: it is never logged.</param>
/// <param name="Version">The <see cref="Domain.Invoices.Invoice.Version"/> the Customer's page read.</param>
public sealed record PayInvoiceCommand(string Token, int Version);