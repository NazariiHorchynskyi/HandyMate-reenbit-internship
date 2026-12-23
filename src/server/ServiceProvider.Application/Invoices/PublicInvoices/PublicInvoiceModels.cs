using ServiceProvider.Application.Estimates;
using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Invoices;

namespace ServiceProvider.Application.Invoices.PublicInvoices;

/// <summary>What the checks and the version poll need of an Invoice found by its token.</summary>
public sealed record PublicInvoiceState(InvoiceStatus Status, DateTimeOffset? LinkExpiresAt, int Version);

/// <summary>An Invoice found by its token: its state for the checks and the Customer's view.</summary>
public sealed record PublicInvoiceRecord(InvoiceStatus Status, DateTimeOffset? LinkExpiresAt, PublicInvoiceView View);

/// <summary>
/// The Invoice as the Customer sees it (Design Note 5.9-T1, section 2): no status, Notes, Provider email, Expenses, Profit or ids.
/// <c>JobTitle</c>, <c>CustomerName</c>, <c>CustomerPhone</c> and <c>Address</c> are the current ones while the Invoice is open and its own copy
/// once closed (BUG-054); the company block is read live. <c>TaxName</c>, <c>TaxRate</c> and <c>Tax</c> are null with no Taxable item. <c>PaidOn</c> with
/// <c>PaymentMethod</c> (BUG-058: the page says "in cash"), or <c>RejectedOn</c> with <c>CustomerComment</c>, is the stored answer;
/// the comment only while <c>RejectedOn</c> is set, so none on a revised one.
/// </summary>
public sealed record PublicInvoiceView(
    string Number,
    string JobTitle,
    DateOnly CreatedOn,
    DocumentCompany Company,
    string CustomerName,
    string? Address,
    string? CustomerPhone,
    IReadOnlyList<PublicInvoiceItem> Items,
    decimal Subtotal,
    string? TaxName,
    decimal? TaxRate,
    decimal? Tax,
    decimal Total,
    int Version,
    DateOnly? PaidOn,
    PaymentMethod? PaymentMethod,
    DateOnly? RejectedOn,
    string? CustomerComment);

public sealed record PublicInvoiceItem(string Name, decimal UnitPrice, CatalogItemType Type, bool Taxable, int Quantity);