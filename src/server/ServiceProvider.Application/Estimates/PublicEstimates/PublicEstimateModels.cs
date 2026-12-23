using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Estimates;

namespace ServiceProvider.Application.Estimates.PublicEstimates;

/// <summary>What the checks and the version poll need of an Estimate found by its token.</summary>
public sealed record PublicEstimateState(EstimateStatus Status, DateTimeOffset? LinkExpiresAt, int Version);

/// <summary>An Estimate found by its token: its state for the checks and the Customer's view.</summary>
public sealed record PublicEstimateRecord(EstimateStatus Status, DateTimeOffset? LinkExpiresAt, PublicEstimateView View);

/// <summary>
/// The Estimate as the Customer sees it (Design Note 4.7-T1, section 2): no status, Notes, Provider email, Expenses, Profit or ids.
/// <c>JobTitle</c>, <c>CustomerName</c>, <c>CustomerPhone</c> and <c>Address</c> are the current ones while the Estimate is open and its own copy
/// once closed (BUG-054); the company block is read live. <c>TaxName</c>, <c>TaxRate</c> and <c>Tax</c> are null with no Taxable item. <c>ApprovedOn</c>,
/// or <c>NotApprovedOn</c> with <c>CustomerComment</c>, is the Customer's stored answer (Stories 4.8 and 4.9); null on a Draft; the comment only while <c>NotApprovedOn</c> is set, so none on a revised one (Design Note 4.11-T1).
/// </summary>
public sealed record PublicEstimateView(
    string Number,
    string JobTitle,
    DateOnly CreatedOn,
    DocumentCompany Company,
    string CustomerName,
    string? Address,
    string? CustomerPhone,
    IReadOnlyList<PublicEstimateItem> Items,
    decimal Subtotal,
    string? TaxName,
    decimal? TaxRate,
    decimal? Tax,
    decimal Total,
    int Version,
    DateOnly? ApprovedOn,
    DateOnly? NotApprovedOn,
    string? CustomerComment);

public sealed record PublicEstimateItem(string Name, decimal UnitPrice, CatalogItemType Type, bool Taxable, int Quantity);