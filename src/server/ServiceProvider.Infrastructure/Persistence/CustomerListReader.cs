using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Customers.ListCustomers;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// Reads the Customer list rows through <see cref="AppDbContext"/> (Design Note 2.2-T2). No explicit check of the
/// current Provider here: the <see cref="AppDbContext.ProviderIsolationFilter"/> query filter adds it to the SQL.
/// </summary>
internal sealed class CustomerListReader(AppDbContext dbContext) : ICustomerListReader
{
    public async Task<IReadOnlyList<CustomerListItem>> ListAsync(CancellationToken cancellationToken) =>
        // One projection in SQL: the email, On-site contact and private notes columns are never selected, and no whole
        // Customer is loaded. The (ProviderId, Name) index finds the Provider's rows; Id keeps equal names in a stable order.
        await dbContext.Customers
            .AsNoTracking()
            .OrderBy(c => c.Name)
            .ThenBy(c => c.Id)
            .Select(c => new CustomerListItem(
                c.Id,
                c.Name,
                c.Phones.OrderBy(phone => phone.Position).Select(phone => phone.Number).ToList(),
                c.Addresses.OrderBy(address => address.Position).Select(address => address.Text).FirstOrDefault()))
            .ToListAsync(cancellationToken);
}