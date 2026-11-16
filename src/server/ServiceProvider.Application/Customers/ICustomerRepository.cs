using ServiceProvider.Domain.Customers;

namespace ServiceProvider.Application.Customers;

/// <summary>Port: adds Customers, loads one to change it and saves the change. Implemented in Infrastructure.</summary>
public interface ICustomerRepository
{
    /// <summary>Adds a new Customer; it is written by the next <see cref="SaveChangesAsync"/>.</summary>
    void Add(Customer customer);

    /// <summary>
    /// The Customer with its phones and Addresses, tracked for a change, or null when it does not exist or belongs to
    /// another Provider (<see cref="Providers.ICurrentProvider"/>): the two cases cannot be told apart.
    /// </summary>
    Task<Customer?> FindAsync(Guid customerId, CancellationToken cancellationToken);

    /// <summary>
    /// Saves the added or loaded Customer, checking that a loaded Customer's <see cref="Customer.Version"/> in the
    /// database is still the one that was loaded.
    /// </summary>
    /// <returns>
    /// True when saved; false when another save changed the Customer after it was loaded. Then nothing is saved, the
    /// loaded Customer is forgotten, and the next <see cref="FindAsync"/> reads the latest data.
    /// </returns>
    Task<bool> SaveChangesAsync(CancellationToken cancellationToken);
}