using ServiceProvider.Application.Estimates;
using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Invoices;

namespace ServiceProvider.Application.Invoices;

/// <summary>An Invoice as <c>GET /api/invoices/{id}</c> returns it (Design Note 5.1-T1): the stored copy of the approved Estimate, the Line items by Position. "Due on receipt" is screen text, not stored. <see cref="Link"/> is the full Customer link while it works, otherwise null; <see cref="LinkExpiresAt"/> as stored (Design Note 5.3-T1). As on the Estimate, <see cref="JobDescription"/> (the Job title) and <see cref="Company"/> (the company block of the Provider's profile) are read live, not stored with the Invoice (Design Note 5.3-T1). <see cref="PaidOn"/> is the day the Invoice was paid, in the Provider's time zone, and <see cref="PaymentMethod"/> how, or null until it is Paid (Story 5.9). <see cref="RejectedOn"/> is the day the Customer rejected it, as stored, and <see cref="CustomerComment"/> the comment, only while <see cref="RejectedOn"/> is set (Story 5.10).</summary>
public sealed record InvoiceDetails(
    Guid Id,
    Guid JobId,
    string Number,
    InvoiceStatus Status,
    DateOnly CreatedOn,
    string CustomerName,
    string? CustomerPhone,
    string? Address,
    string JobDescription,
    decimal Subtotal,
    string? TaxName,
    decimal? TaxRate,
    decimal? Tax,
    decimal Total,
    int Version,
    IReadOnlyList<InvoiceItemDetails> Items,
    DocumentCompany Company,
    string? Link = null,
    DateTimeOffset? LinkExpiresAt = null,
    DateOnly? PaidOn = null,
    PaymentMethod? PaymentMethod = null,
    DateOnly? RejectedOn = null,
    string? CustomerComment = null);

/// <summary>One Line item of an Invoice.</summary>
public sealed record InvoiceItemDetails(Guid Id, string Name, decimal UnitPrice, CatalogItemType Type, bool Taxable, int Quantity);