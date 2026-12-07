using ServiceProvider.Domain.Invoices;

namespace ServiceProvider.Application.Invoices;

/// <summary>The Invoice of a Job as <c>GET /api/jobs/{id}</c> shows it (Design Note 5.1-T1): the stored total and the version as read now.</summary>
public sealed record InvoiceSummary(Guid Id, string Number, InvoiceStatus Status, DateOnly CreatedOn, decimal Total, int Version);