using ServiceProvider.Application.Estimates;

namespace ServiceProvider.Application.Invoices.UpdateInvoice;

/// <param name="InvoiceId">The Invoice to edit; only the signed-in Provider's own Invoices are found.</param>
/// <param name="Items">The full list of Line items as typed; they replace the old ones.</param>
/// <param name="Version">The <see cref="Domain.Invoices.Invoice.Version"/> the client read.</param>
public sealed record UpdateInvoiceCommand(Guid InvoiceId, IReadOnlyList<EstimateItemInput?>? Items, int Version);