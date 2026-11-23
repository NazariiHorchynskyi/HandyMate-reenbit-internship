namespace ServiceProvider.Application.Customers.GetCustomer;

/// <summary>Port: reads one Customer card for display. Implemented in Infrastructure.</summary>
public interface ICustomerReader
{
    /// <summary>
    /// The full Customer card with its phones and Addresses in their saved order, or null when it does not exist or
    /// belongs to another Provider (<see cref="Providers.ICurrentProvider"/>): the two cases cannot be told apart.
    /// </summary>
    Task<CustomerDetails?> FindAsync(Guid customerId, CancellationToken cancellationToken);
}