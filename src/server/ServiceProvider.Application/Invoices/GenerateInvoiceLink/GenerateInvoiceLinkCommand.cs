namespace ServiceProvider.Application.Invoices.GenerateInvoiceLink;

/// <param name="InvoiceId">The Invoice to give a link; only the signed-in Provider's own Invoices are found.</param>
public sealed record GenerateInvoiceLinkCommand(Guid InvoiceId);