using ServiceProvider.Application.Estimates;

namespace ServiceProvider.Application.Invoices.CreateInvoice;

public sealed record CreateInvoiceCommand(Guid JobId, IReadOnlyList<EstimateItemInput?>? Items);