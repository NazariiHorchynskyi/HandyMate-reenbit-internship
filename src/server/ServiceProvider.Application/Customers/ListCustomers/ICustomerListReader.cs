namespace ServiceProvider.Application.Customers.ListCustomers;

/// <summary>Port: reads the Customer list rows. Implemented in Infrastructure.</summary>
public interface ICustomerListReader
{
    /// <summary>
    /// The active (<paramref name="archived"/> false) or the archived (true) Customers of the current Provider
    /// (<see cref="Providers.ICurrentProvider"/>), ordered by name and then by id, with the number of the Provider's
    /// archived Customers either way. Another Provider's Customers are never included or counted.
    /// </summary>
    Task<CustomerList> ListAsync(bool archived, CancellationToken cancellationToken);
}