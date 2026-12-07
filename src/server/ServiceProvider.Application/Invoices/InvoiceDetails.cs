using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Invoices;

namespace ServiceProvider.Application.Invoices;

/// <summary>An Invoice as <c>GET /api/invoices/{id}</c> returns it (Design Note 5.1-T1): the stored copy of the approved Estimate, the Line items by Position. "Due on receipt" is screen text, not stored.</summary>
public sealed record InvoiceDetails(
    Guid Id,
    Guid JobId,
    string Number,
    InvoiceStatus Status,
    DateOnly CreatedOn,
    string CustomerName,
    string? CustomerPhone,
    string? Address,
    decimal Subtotal,
    string? TaxName,
    decimal? TaxRate,
    decimal? Tax,
    decimal Total,
    int Version,
    IReadOnlyList<InvoiceItemDetails> Items);

/// <summary>One Line item of an Invoice.</summary>
public sealed record InvoiceItemDetails(Guid Id, string Name, decimal UnitPrice, CatalogItemType Type, bool Taxable, int Quantity);