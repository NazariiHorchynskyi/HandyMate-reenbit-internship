namespace ServiceProvider.Application.Invoices.PayInvoiceInCash;

/// <summary>The signed-in Provider records a payment in cash or by check (Story 5.9, Design Note 5.9-T1, decision 20).</summary>
/// <param name="InvoiceId">The Invoice to mark Paid; only the signed-in Provider's own Invoices are found.</param>
/// <param name="Version">The <see cref="Domain.Invoices.Invoice.Version"/> the Provider's screen read.</param>
public sealed record PayInvoiceInCashCommand(Guid InvoiceId, int Version);