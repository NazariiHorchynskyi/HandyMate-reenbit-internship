using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Invoices.PublicInvoices;
using ServiceProvider.Application.Providers;
using ServiceProvider.Application.Providers.GetProvider;
using ServiceProvider.Domain.CatalogItems;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// Reads an Invoice by the token of its link, for the Customer (Story 5.9, Design Note 5.9-T1), the twin of
/// <see cref="PublicEstimateReader"/>. Nobody is signed in, so this is a place that ignores
/// <see cref="AppDbContext.ProviderIsolationFilter"/> (on Invoices, Jobs, Customers and Providers). Every query starts from the token and
/// projects a small model, and the Job and the Customer are joined through the document's own Provider, so no
/// other Provider's data can come in. The token is compared with plain equality: the column is
/// <c>Latin1_General_BIN2</c>, so the match is exact and case-sensitive. The company block is read live, with the logo link signed.
/// </summary>
internal sealed class PublicInvoiceReader(AppDbContext dbContext, IFileStorage fileStorage) : IPublicInvoiceReader
{
    public async Task<PublicInvoiceRecord?> FindAsync(string token, CancellationToken cancellationToken)
    {
        var row = await (
            from shown in dbContext.Invoices.IgnoreQueryFilters([AppDbContext.ProviderIsolationFilter]).AsNoTracking()
                .WithDetails(
                    dbContext.Jobs.IgnoreQueryFilters([AppDbContext.ProviderIsolationFilter]),
                    dbContext.Customers.IgnoreQueryFilters([AppDbContext.ProviderIsolationFilter]))
            let invoice = shown.Invoice
            join provider in dbContext.Providers.IgnoreQueryFilters([AppDbContext.ProviderIsolationFilter]).AsNoTracking() on invoice.ProviderId equals provider.Id
            where invoice.LinkToken == token
            select new
            {
                invoice.Status,
                invoice.LinkExpiresAt,
                invoice.Number,
                shown.JobTitle,
                invoice.CreatedOn,
                shown.CustomerName,
                shown.Address,
                shown.CustomerPhone,
                Items = invoice.Items
                    .OrderBy(item => item.Position)
                    .Select(item => new PublicInvoiceItem(
                        item.Name,
                        item.UnitPrice,
                        item.Type,
                        item.TaxStatus == TaxStatus.Taxable,
                        item.Quantity))
                    .ToList(),
                invoice.Subtotal,
                invoice.TaxName,
                invoice.TaxRate,
                invoice.Tax,
                invoice.Total,
                invoice.Version,
                invoice.PaidOn,
                invoice.PaymentMethod,
                invoice.RejectedOn,
                // The comment stays stored after a revise; it is shown only while RejectedOn is set, which a revise clears.
                CustomerComment = invoice.RejectedOn != null ? invoice.CustomerComment : null,
                Provider = provider,
            })
            .SingleOrDefaultAsync(cancellationToken);

        if (row is null)
        {
            return null;
        }

        var profile = await ProviderProfile.FromAsync(row.Provider, fileStorage, cancellationToken);
        var view = new PublicInvoiceView(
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
            row.PaidOn,
            row.PaymentMethod,
            row.RejectedOn,
            row.CustomerComment);

        return new PublicInvoiceRecord(row.Status, row.LinkExpiresAt, view);
    }

    public Task<PublicInvoiceState?> FindStateAsync(string token, CancellationToken cancellationToken) =>
        dbContext.Invoices
            .IgnoreQueryFilters([AppDbContext.ProviderIsolationFilter])
            .AsNoTracking()
            .Where(invoice => invoice.LinkToken == token)
            .Select(invoice => new PublicInvoiceState(invoice.Status, invoice.LinkExpiresAt, invoice.Version))
            .SingleOrDefaultAsync(cancellationToken);
}