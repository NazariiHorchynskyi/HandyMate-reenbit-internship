namespace ServiceProvider.Application.Invoices.DeleteInvoice;

/// <param name="InvoiceId">The Invoice to delete; only the signed-in Provider's own Invoices are found.</param>
/// <param name="Version">The <see cref="Domain.Invoices.Invoice.Version"/> the client read.</param>
public sealed record DeleteInvoiceCommand(Guid InvoiceId, int Version);