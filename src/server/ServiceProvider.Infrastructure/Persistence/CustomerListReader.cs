using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Customers.ListCustomers;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// Reads the Customer list rows and the archived count through <see cref="AppDbContext"/> (Design Notes 2.2-T2 and
/// 2.3-T5). No explicit check of the current Provider here: the <see cref="AppDbContext.ProviderIsolationFilter"/> query
/// filter adds it to the SQL of both queries.
/// </summary>
internal sealed class CustomerListReader(AppDbContext dbContext) : ICustomerListReader
{
    public async Task<CustomerList> ListAsync(bool archived, CancellationToken cancellationToken)
    {
        // The archive condition is explicit here, not a global filter: the card read and the duplicate phone check still
        // see archived Customers. It is chosen in C#, so each list gets a plain IS NULL or IS NOT NULL in SQL.
        var customers = dbContext.Customers.AsNoTracking();
        customers = archived
            ? customers.Where(c => c.ArchivedAt != null)
            : customers.Where(c => c.ArchivedAt == null);

        // One projection in SQL: the On-site contact and private notes columns are never selected, and no whole
        // Customer is loaded. The (ProviderId, Name) index finds the Provider's rows; Id keeps equal names in a stable order.
        var items = await customers
            .OrderBy(c => c.Name)
            .ThenBy(c => c.Id)
            .Select(c => new CustomerListItem(
                c.Id,
                c.Name,
                c.Email,
                c.Phones.OrderBy(phone => phone.Position).Select(phone => phone.Number).ToList(),
                c.Addresses.OrderBy(address => address.Position).Select(address => address.Text).FirstOrDefault()))
            .ToListAsync(cancellationToken);

        // The archived list holds every archived Customer, so its length is the count. The active list needs a separate
        // scalar query (one DbContext, so awaited after the rows); an archive or restore between the two queries is fixed by
        // the next load, which follows every archive and restore.
        var archivedCount = archived
            ? items.Count
            : await dbContext.Customers.CountAsync(c => c.ArchivedAt != null, cancellationToken);

        return new CustomerList(items, archivedCount);
    }
}