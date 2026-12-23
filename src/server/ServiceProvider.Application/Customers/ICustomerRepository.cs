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
    /// Whether the Customer has a Job, in any status: then they can't be deleted (Story 2.3). False for another Provider's
    /// Customer.
    /// </summary>
    Task<bool> HasJobsAsync(Guid customerId, CancellationToken cancellationToken);

    /// <summary>
    /// Deletes the Customer at once, with their phones and Addresses, if they are the current Provider's, are not
    /// archived and have no Job (Story 2.3, Design Note 2.3-T6). One statement with the rules in it: it does not look at <see cref="Customer.Version"/>,
    /// and it needs no <see cref="SaveChangesAsync"/>.
    /// </summary>
    /// <returns>
    /// True when deleted; false when nothing was: the Customer does not exist, is another Provider's, is archived, or has a Job,
    /// also one added at the same moment.
    /// </returns>
    Task<bool> DeleteWithoutJobsAsync(Guid customerId, CancellationToken cancellationToken);

    /// <summary>
    /// Another Customer of the current Provider (<see cref="Providers.ICurrentProvider"/>) that has one of the phone
    /// numbers, or null when none has (Design Note 2.1-T3). The numbers are compared as the saved 10 digits. With
    /// several matches the one for the earliest number in <paramref name="numbers"/> wins, then the lowest name, then
    /// the lowest id, so the same request always names the same Customer.
    /// </summary>
    /// <param name="numbers">The numbers as 10 digits, in the order of the request.</param>
    /// <param name="exceptCustomerId">The Customer being edited, whose own numbers never count; null for a new one.</param>
    /// <param name="cancellationToken">Cancels the lookup.</param>
    Task<DuplicateCustomer?> FindOtherWithPhoneAsync(
        IReadOnlyList<string> numbers,
        Guid? exceptCustomerId,
        CancellationToken cancellationToken);

    /// <summary>
    /// Saves the added or loaded Customer, checking that a loaded Customer's <see cref="Customer.Version"/> in the
    /// database is still the one that was loaded.
    /// </summary>
    /// <returns>
    /// True when saved; false when another save changed the Customer after it was loaded. Then nothing is saved, the
    /// loaded Customer is forgotten, and the next <see cref="FindAsync"/> reads the latest data.
    /// </returns>
    Task<bool> SaveChangesAsync(CancellationToken cancellationToken);

    /// <summary>
    /// <see cref="SaveChangesAsync"/> for an edit that changed the name or the first phone, which the Customer's open documents show
    /// (BUG-054): in the same transaction the Version of each open Estimate and Invoice of their Jobs rises by 1, so the Customer's page
    /// says it was updated and an answer to the old details is refused. Closed documents are not touched.
    /// </summary>
    /// <returns>As <see cref="SaveChangesAsync"/>; when false no document changed either.</returns>
    Task<bool> SaveShownDetailsAsync(Guid customerId, CancellationToken cancellationToken);
}