using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Estimates;
using ServiceProvider.Application.Invoices;
using ServiceProvider.Application.Providers;
using ServiceProvider.Application.Providers.GetProvider;
using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Estimates;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// Reads an Invoice with its Line items by Position through the isolation filter (Story 5.1, Design Note 5.1-T1), and its full
/// Customer link while it works (Design Note 5.3-T1). As the Estimate read (<see cref="EstimateReader"/>), the Job and
/// Customer details follow the one rule (<see cref="InvoiceDetailsQuery"/>) and the company block is read live from the Provider's
/// profile, with the logo link signed here (no storage call for a Provider without a logo).
/// </summary>
internal sealed class InvoiceReader(
    AppDbContext dbContext,
    IFileStorage fileStorage,
    IInvoiceLinkBuilder linkBuilder,
    TimeProvider timeProvider) : IInvoiceReader
{
    public Task<InvoiceDetails?> GetAsync(Guid invoiceId, CancellationToken cancellationToken) =>
        GetAsync(invoiceId, timeProvider.GetUtcNow(), cancellationToken);

    // One no-tracking query that joins the Job and its Customer for the details to show (InvoiceDetailsQuery, BUG-054);
    // another Provider's Invoice is a miss, as a missing one. The Line items are sorted in SQL by Position.
    public async Task<InvoiceDetails?> GetAsync(Guid invoiceId, DateTimeOffset asOf, CancellationToken cancellationToken)
    {
        var row = await (
            from shown in dbContext.Invoices.AsNoTracking().WithDetails(dbContext.Jobs, dbContext.Customers)
            let invoice = shown.Invoice
            where invoice.Id == invoiceId
            select new
            {
                invoice.Id,
                invoice.JobId,
                invoice.ProviderId,
                invoice.Number,
                invoice.Status,
                invoice.CreatedOn,
                shown.CustomerName,
                shown.CustomerPhone,
                shown.Address,
                shown.JobTitle,
                invoice.Subtotal,
                invoice.TaxName,
                invoice.TaxRate,
                invoice.Tax,
                invoice.Total,
                invoice.Version,
                invoice.LinkToken,
                invoice.LinkExpiresAt,
                invoice.PaidOn,
                invoice.PaymentMethod,
                invoice.RejectedOn,
                // The comment stays stored after a Revise; it is shown only while RejectedOn is set, which a Revise and Move to Active
                // clear and a Cancel keeps (Design Note 5.10/5.11-T1, decision 8).
                CustomerComment = invoice.RejectedOn != null ? invoice.CustomerComment : null,
                Items = invoice.Items
                    .OrderBy(item => item.Position)
                    .Select(item => new InvoiceItemDetails(
                        item.Id,
                        item.Name,
                        item.UnitPrice,
                        item.Type,
                        item.TaxStatus == TaxStatus.Taxable,
                        item.Quantity))
                    .ToList(),
            })
            .SingleOrDefaultAsync(cancellationToken);

        if (row is null)
        {
            return null;
        }

        // The Invoice belongs to the current Provider, whose own row always exists.
        var provider = await dbContext.Providers
            .AsNoTracking()
            .SingleAsync(each => each.Id == row.ProviderId, cancellationToken);
        var profile = await ProviderProfile.FromAsync(provider, fileStorage, cancellationToken);

        // The full link only while it works at asOf (Design Note 5.3-T1); the time is returned as stored, also after it passed.
        var link = row.LinkToken is not null && DocumentRules.IsLinkWorking(row.LinkExpiresAt, asOf)
            ? linkBuilder.InvoicePageLink(row.LinkToken).AbsoluteUri
            : null;

        return new InvoiceDetails(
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
            row.PaidOn,
            row.PaymentMethod,
            row.RejectedOn,
            row.CustomerComment);
    }
}