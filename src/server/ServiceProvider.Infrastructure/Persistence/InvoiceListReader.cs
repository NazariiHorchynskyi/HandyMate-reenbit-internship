using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Invoices.ListInvoices;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// Reads the Invoices list rows through <see cref="AppDbContext"/> in one SQL query (Design Note 5.5-T1). No explicit check
/// of the current Provider here: the <see cref="AppDbContext.ProviderIsolationFilter"/> query filter adds it to the SQL for
/// both Invoices and Jobs. No Line items are loaded.
/// </summary>
internal sealed class InvoiceListReader(AppDbContext dbContext) : IInvoiceListReader
{
    public async Task<IReadOnlyList<InvoiceListItem>> ListAsync(CancellationToken cancellationToken) =>
        await (
            from invoice in dbContext.Invoices.AsNoTracking()
            join job in dbContext.Jobs.AsNoTracking() on invoice.JobId equals job.Id
            // Number is "I-" plus four digits with zeros on the left (InvoiceRules.FormatNumber), so the text order is the number
            // order for Invoices made on the same day. It stops matching after I-9999: a Provider's data is deleted after 2 years,
            // so that is not reachable, but a change of the format must revisit this.
            orderby invoice.CreatedOn descending, invoice.Number descending
            select new InvoiceListItem(
                invoice.Id,
                invoice.Number,
                invoice.Status,
                invoice.CreatedOn,
                invoice.Total,
                invoice.JobId,
                job.Description,
                invoice.CustomerName,
                invoice.Address))
            .ToListAsync(cancellationToken);
}