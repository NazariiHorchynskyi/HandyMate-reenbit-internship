using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Estimates;

namespace ServiceProvider.Application.Estimates;

/// <summary>An Estimate as the create and read answers return it (Design Note 4.1-T1, section 2). <c>Link</c> is the full URL while the link works, else null; <c>LinkExpiresAt</c> is as stored; <c>ApprovedOn</c>, <c>NotApprovedOn</c> and <c>CustomerComment</c> are the Customer's answer (Stories 4.8 and 4.9); <c>CustomerComment</c> is returned only while <c>NotApprovedOn</c> is set: it stays stored after a revise, which clears <c>NotApprovedOn</c> (Design Note 4.11-T1). The tax and the money are the stored values (Design Note 4.3-T1); <c>TaxName</c>, <c>TaxRate</c> and <c>Tax</c> are null with no Taxable Line item. The Job title is read live (the Job can be edited in 3.6), the Line items come by Position and the company block is read live from the Provider profile, not stored with the Estimate. <c>HasInvoice</c> says that the Estimate's Job has an Invoice, read live (Story 5.4, Design Note 5.4-T1).</summary>
public sealed record EstimateDetails(
    Guid Id,
    Guid JobId,
    string Number,
    EstimateStatus Status,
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
    IReadOnlyList<EstimateItemDetails> Items,
    DocumentCompany Company,
    string? Link,
    DateTimeOffset? LinkExpiresAt,
    DateOnly? ApprovedOn,
    DateOnly? NotApprovedOn,
    string? CustomerComment,
    bool HasInvoice);

public sealed record EstimateItemDetails(Guid Id, string Name, decimal UnitPrice, CatalogItemType Type, bool Taxable, int Quantity);

/// <param name="LogoUrl">A short-lived read link; null when the Provider has no logo.</param>
/// <param name="BusinessName">Null when not set.</param>
/// <param name="Phones">10 digits each, in the Provider's order.</param>
/// <param name="Address">Null when none.</param>
public sealed record DocumentCompany(string? LogoUrl, string? BusinessName, IReadOnlyList<string> Phones, string? Address);