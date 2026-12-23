using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Invoices.ListInvoices;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// Reads the Invoices list rows through <see cref="AppDbContext"/> in one SQL query (Design Note 5.5-T1). No explicit check
/// of the current Provider here: the <see cref="AppDbContext.ProviderIsolationFilter"/> query filter adds it to the SQL for
/// Invoices, Jobs and Customers. The details follow the one rule (<see cref="InvoiceDetailsQuery"/>, BUG-054). No Line items are loaded.
/// </summary>
internal sealed class InvoiceListReader(AppDbContext dbContext) : IInvoiceListReader
{
    public async Task<IReadOnlyList<InvoiceListItem>> ListAsync(CancellationToken cancellationToken) =>
        await (
            from shown in dbContext.Invoices.AsNoTracking().WithDetails(dbContext.Jobs, dbContext.Customers)
            let invoice = shown.Invoice
            // Number is "I-" plus the digits with zeros on the left (InvoiceRules.FormatNumber). A longer number is a bigger one, so the
            // length comes first and the text order breaks ties: I-0047 before I-0046, and I-10000 before I-9999.
            orderby invoice.CreatedOn descending, invoice.Number.Length descending, invoice.Number descending
            select new InvoiceListItem(
                invoice.Id,
                invoice.Number,
                invoice.Status,
                invoice.CreatedOn,
                invoice.Total,
                invoice.JobId,
                shown.JobTitle,
                shown.CustomerName,
                shown.Address))
            .ToListAsync(cancellationToken);
}