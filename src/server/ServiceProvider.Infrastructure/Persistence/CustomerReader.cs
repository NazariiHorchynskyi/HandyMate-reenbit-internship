using Microsoft.EntityFrameworkCore;

using ServiceProvider.Application.Customers.GetCustomer;

namespace ServiceProvider.Infrastructure.Persistence;

/// <summary>
/// Reads Customer cards through <see cref="AppDbContext"/>. No explicit check of the current Provider here: the
/// <see cref="AppDbContext.ProviderIsolationFilter"/> query filter adds it to the SQL.
/// </summary>
internal sealed class CustomerReader(AppDbContext dbContext) : ICustomerReader
{
    public async Task<CustomerDetails?> FindAsync(Guid customerId, CancellationToken cancellationToken)
    {
        // The whole Customer (its owned phones and Addresses come with it), so the card is built by the same mapping as
        // the create and edit answers, and the lists come in Position order.
        var customer = await dbContext.Customers
            .AsNoTracking()
            .SingleOrDefaultAsync(c => c.Id == customerId, cancellationToken);

        if (customer is null)
        {
            return null;
        }

        var hasJobs = await dbContext.Jobs.AnyAsync(job => job.CustomerId == customerId, cancellationToken);
        return CustomerDetails.From(customer, hasJobs);
    }
}