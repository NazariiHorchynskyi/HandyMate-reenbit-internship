namespace ServiceProvider.Application.Customers.ListCustomers;

/// <summary>Port: reads the Customer list rows. Implemented in Infrastructure.</summary>
public interface ICustomerListReader
{
    /// <summary>
    /// Every Customer of the current Provider (<see cref="Providers.ICurrentProvider"/>), ordered by name and then by
    /// id; empty when there are none. Another Provider's Customers are never included.
    /// </summary>
    Task<IReadOnlyList<CustomerListItem>> ListAsync(CancellationToken cancellationToken);
}