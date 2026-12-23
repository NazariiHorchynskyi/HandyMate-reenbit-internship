using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Providers;
using ServiceProvider.Application.Providers.GetProvider;
using ServiceProvider.Domain.Estimates;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// Reads an Estimate through <see cref="AppDbContext"/> (Story 4.1, Design Note 4.1-T1). The isolation query filter limits
/// the read to the current Provider, so another Provider's Estimate is a miss. The company block is read live from the
/// Provider's profile, with the logo link signed here (no storage call for a Provider without a logo).
/// </summary>
internal sealed class EstimateReader(
    AppDbContext dbContext,
    IFileStorage fileStorage,
    IEstimateLinkBuilder linkBuilder,
    TimeProvider timeProvider) : IEstimateReader
{
    public Task<EstimateDetails?> GetAsync(Guid estimateId, CancellationToken cancellationToken) =>
        GetAsync(estimateId, timeProvider.GetUtcNow(), cancellationToken);

    public async Task<EstimateDetails?> GetAsync(Guid estimateId, DateTimeOffset asOf, CancellationToken cancellationToken)
    {
        // One no-tracking query that joins the Job and its Customer (through their own filters) for the details to show
        // (EstimateDetailsQuery, BUG-054). The Line items are sorted in SQL by Position.
        var row = await (
            from shown in dbContext.Estimates.AsNoTracking().WithDetails(dbContext.Jobs, dbContext.Customers)
            let estimate = shown.Estimate
            where estimate.Id == estimateId
            select new
            {
                estimate.Id,
                estimate.JobId,
                estimate.ProviderId,
                estimate.Number,
                estimate.Status,
                estimate.CreatedOn,
                shown.CustomerName,
                shown.CustomerPhone,
                shown.Address,
                shown.JobTitle,
                estimate.Subtotal,
                estimate.TaxName,
                estimate.TaxRate,
                estimate.Tax,
                estimate.Total,
                estimate.Version,
                estimate.LinkToken,
                estimate.LinkExpiresAt,
                estimate.ApprovedOn,
                estimate.NotApprovedOn,
                // The comment stays stored after a revise; it is shown only while NotApprovedOn is set, which a revise clears and a
                // Cancel keeps (Design Note 4.11-T1, the human's decision of 2026-12-07).
                CustomerComment = estimate.NotApprovedOn != null ? estimate.CustomerComment : null,
                // The Job has an Invoice in any status (Story 5.4, Design Note 5.4-T1), read through the Invoice's own filter: the same
                // check as EstimateRepository.JobHasInvoiceAsync, which refuses Edit, Delete and Revise, so the screen never differs.
                HasInvoice = dbContext.Invoices.Any(invoice => invoice.JobId == estimate.JobId),
                Items = estimate.Items
                    .OrderBy(item => item.Position)
                    .Select(item => new EstimateItemDetails(
                        item.Id,
                        item.Name,
                        item.UnitPrice,
                        item.Type,
                        item.TaxStatus == Domain.CatalogItems.TaxStatus.Taxable,
                        item.Quantity))
                    .ToList(),
            })
            .SingleOrDefaultAsync(cancellationToken);

        if (row is null)
        {
            return null;
        }

        // The Estimate belongs to the current Provider, whose own row always exists.
        var provider = await dbContext.Providers
            .AsNoTracking()
            .SingleAsync(each => each.Id == row.ProviderId, cancellationToken);
        var profile = await ProviderProfile.FromAsync(provider, fileStorage, cancellationToken);

        // The full link only while it works at asOf (Design Note 4.6-T1); the time is returned as stored, also after it passed.
        var link = row.LinkToken is not null && DocumentRules.IsLinkWorking(row.LinkExpiresAt, asOf)
            ? linkBuilder.EstimatePageLink(row.LinkToken).AbsoluteUri
            : null;

        return new EstimateDetails(
            row.Id,
            row.JobId,
            row.Number,
            row.Status,
            row.CreatedOn,
            row.CustomerName,
            row.CustomerPhone,
            row.Address,
            row.JobTitle,
            row.Subtotal,
            row.TaxName,
            row.TaxRate,
            row.Tax,
            row.Total,
            row.Version,
            row.Items,
            new DocumentCompany(profile.LogoUrl, profile.BusinessName, profile.Phones, profile.Address),
            link,
            row.LinkExpiresAt,
            row.ApprovedOn,
            row.NotApprovedOn,
            row.CustomerComment,
            row.HasInvoice);
    }
}