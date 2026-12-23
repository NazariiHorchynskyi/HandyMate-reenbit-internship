using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Estimates.PublicEstimates;
using ServiceProvider.Application.Providers;
using ServiceProvider.Application.Providers.GetProvider;
using ServiceProvider.Domain.CatalogItems;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// Reads an Estimate by the token of its link, for the Customer (Story 4.7, Design Note 4.7-T1). Nobody is signed in, so this is
/// the one place that ignores <see cref="AppDbContext.ProviderIsolationFilter"/> (on Estimates, Jobs, Customers and Providers). Every query
/// starts from the token and projects a small model, and the Job and the Customer are joined through the document's
/// own Provider, so no other Provider's data can come in. The token is compared with plain equality: the column is <c>Latin1_General_BIN2</c>, so the match is exact and case-sensitive. The company block is read live,
/// with the logo link signed by the code of the Provider's own Estimate.
/// </summary>
internal sealed class PublicEstimateReader(AppDbContext dbContext, IFileStorage fileStorage) : IPublicEstimateReader
{
    public async Task<PublicEstimateRecord?> FindAsync(string token, CancellationToken cancellationToken)
    {
        var row = await (
            from shown in dbContext.Estimates.IgnoreQueryFilters([AppDbContext.ProviderIsolationFilter]).AsNoTracking()
                .WithDetails(
                    dbContext.Jobs.IgnoreQueryFilters([AppDbContext.ProviderIsolationFilter]),
                    dbContext.Customers.IgnoreQueryFilters([AppDbContext.ProviderIsolationFilter]))
            let estimate = shown.Estimate
            join provider in dbContext.Providers.IgnoreQueryFilters([AppDbContext.ProviderIsolationFilter]).AsNoTracking() on estimate.ProviderId equals provider.Id
            where estimate.LinkToken == token
            select new
            {
                estimate.Status,
                estimate.LinkExpiresAt,
                estimate.Number,
                shown.JobTitle,
                estimate.CreatedOn,
                shown.CustomerName,
                shown.Address,
                shown.CustomerPhone,
                Items = estimate.Items
                    .OrderBy(item => item.Position)
                    .Select(item => new PublicEstimateItem(
                        item.Name,
                        item.UnitPrice,
                        item.Type,
                        item.TaxStatus == TaxStatus.Taxable,
                        item.Quantity))
                    .ToList(),
                estimate.Subtotal,
                estimate.TaxName,
                estimate.TaxRate,
                estimate.Tax,
                estimate.Total,
                estimate.Version,
                estimate.ApprovedOn,
                estimate.NotApprovedOn,
                // The comment stays stored after a revise; it is shown only while NotApprovedOn is set, which a revise clears and a
                // Cancel keeps (Design Note 4.11-T1, the human's decision of 2026-12-07).
                CustomerComment = estimate.NotApprovedOn != null ? estimate.CustomerComment : null,
                Provider = provider,
            })
            .SingleOrDefaultAsync(cancellationToken);

        if (row is null)
        {
            return null;
        }

        var profile = await ProviderProfile.FromAsync(row.Provider, fileStorage, cancellationToken);
        var view = new PublicEstimateView(
            row.Number,
            row.JobTitle,
            row.CreatedOn,
            new DocumentCompany(profile.LogoUrl, profile.BusinessName, profile.Phones, profile.Address),
            row.CustomerName,
            row.Address,
            row.CustomerPhone,
            row.Items,
            row.Subtotal,
            row.TaxName,
            row.TaxRate,
            row.Tax,
            row.Total,
            row.Version,
            row.ApprovedOn,
            row.NotApprovedOn,
            row.CustomerComment);

        return new PublicEstimateRecord(row.Status, row.LinkExpiresAt, view);
    }

    public Task<PublicEstimateState?> FindStateAsync(string token, CancellationToken cancellationToken) =>
        dbContext.Estimates
            .IgnoreQueryFilters([AppDbContext.ProviderIsolationFilter])
            .AsNoTracking()
            .Where(estimate => estimate.LinkToken == token)
            .Select(estimate => new PublicEstimateState(estimate.Status, estimate.LinkExpiresAt, estimate.Version))
            .SingleOrDefaultAsync(cancellationToken);
}