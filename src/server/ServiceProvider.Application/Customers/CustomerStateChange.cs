using ServiceProvider.Application.Customers.GetCustomer;
using ServiceProvider.Domain.Customers;

namespace ServiceProvider.Application.Customers;

/// <summary>
/// The steps Archive and Restore share (Design Note 2.3-T2): load the Customer, change its state, save. A Customer that
/// is already in the wanted state is answered with its card unchanged and nothing is saved, so a repeat is safe. A save
/// that lost a race is <see cref="CustomerChangeStatus.ChangedElsewhere"/>, as on an edit: there is no retry.
/// </summary>
internal static class CustomerStateChange
{
    /// <param name="repository">Loads through the isolation filter and saves.</param>
    /// <param name="customerId">The Customer to change.</param>
    /// <param name="change">Changes the loaded Customer; returns false when it was already in the wanted state.</param>
    /// <param name="cancellationToken">Cancels the work.</param>
    public static async Task<CustomerChangeResult> ApplyAsync(
        ICustomerRepository repository,
        Guid customerId,
        Func<Customer, bool> change,
        CancellationToken cancellationToken)
    {
        var customer = await repository.FindAsync(customerId, cancellationToken);
        if (customer is null)
        {
            return CustomerChangeResult.NotFound();
        }

        // Read before the save, so a failure here leaves the Customer unchanged.
        var hasJobs = await repository.HasJobsAsync(customerId, cancellationToken);

        // The Version check of the database catches a save that got in after the load above.
        return !change(customer) || await repository.SaveChangesAsync(cancellationToken)
            ? CustomerChangeResult.Saved(CustomerDetails.From(customer, hasJobs))
            : CustomerChangeResult.ChangedElsewhere();
    }
}