using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Invoices;

namespace ServiceProvider.Application.Invoices;

/// <summary>An Invoice as <c>GET /api/invoices/{id}</c> returns it (Design Note 5.1-T1): the stored copy of the approved Estimate, the Line items by Position. "Due on receipt" is screen text, not stored. <see cref="Link"/> is the full Customer link while it works, otherwise null; <see cref="LinkExpiresAt"/> as stored (Design Note 5.3-T1).</summary>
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
    IReadOnlyList<InvoiceItemDetails> Items,
    string? Link = null,
    DateTimeOffset? LinkExpiresAt = null);

/// <summary>One Line item of an Invoice.</summary>
public sealed record InvoiceItemDetails(Guid Id, string Name, decimal UnitPrice, CatalogItemType Type, bool Taxable, int Quantity);