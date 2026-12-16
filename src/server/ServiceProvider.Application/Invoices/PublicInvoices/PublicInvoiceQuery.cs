namespace ServiceProvider.Application.Invoices.PublicInvoices;

/// <param name="Token">The token from the link, as sent: it is never logged.</param>
public sealed record PublicInvoiceQuery(string Token);

/// <summary>The number the Customer's page polls.</summary>
public sealed record PublicInvoiceVersion(int Version);