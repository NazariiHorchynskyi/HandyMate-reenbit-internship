using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Invoices;
using ServiceProvider.Domain.CatalogItems;
using ServiceProvider.Domain.Estimates;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>Reads an Invoice with its Line items by Position through the isolation filter (Story 5.1, Design Note 5.1-T1), and its full Customer link while it works (Design Note 5.3-T1).</summary>
internal sealed class InvoiceReader(AppDbContext dbContext, IInvoiceLinkBuilder linkBuilder, TimeProvider timeProvider) : IInvoiceReader
{
    public Task<InvoiceDetails?> GetAsync(Guid invoiceId, CancellationToken cancellationToken) =>
        GetAsync(invoiceId, timeProvider.GetUtcNow(), cancellationToken);

    // One no-tracking query; another Provider's Invoice is a miss, as a missing one. The Line items are sorted in SQL by Position.
    public async Task<InvoiceDetails?> GetAsync(Guid invoiceId, DateTimeOffset asOf, CancellationToken cancellationToken)
    {
        var row = await dbContext.Invoices
            .AsNoTracking()
            .Where(invoice => invoice.Id == invoiceId)
            .Select(invoice => new
            {
                invoice.LinkToken,
                Details = new InvoiceDetails(
                    invoice.Id,
                    invoice.JobId,
                    invoice.Number,
                    invoice.Status,
                    invoice.CreatedOn,
                    invoice.CustomerName,
                    invoice.CustomerPhone,
                    invoice.Address,
                    invoice.Subtotal,
                    invoice.TaxName,
                    invoice.TaxRate,
                    invoice.Tax,
                    invoice.Total,
                    invoice.Version,
                    invoice.Items
                        .OrderBy(item => item.Position)
                        .Select(item => new InvoiceItemDetails(
                            item.Id,
                            item.Name,
                            item.UnitPrice,
                            item.Type,
                            item.TaxStatus == TaxStatus.Taxable,
                            item.Quantity))
                        .ToList(),
                    null,
                    invoice.LinkExpiresAt),
            })
            .SingleOrDefaultAsync(cancellationToken);

        if (row is null)
        {
            return null;
        }

        // The full link only while it works at asOf (Design Note 5.3-T1); the time is returned as stored, also after it passed.
        var link = row.LinkToken is not null && EstimateRules.IsLinkWorking(row.Details.LinkExpiresAt, asOf)
            ? linkBuilder.InvoicePageLink(row.LinkToken).AbsoluteUri
            : null;

        return row.Details with { Link = link };
    }
}