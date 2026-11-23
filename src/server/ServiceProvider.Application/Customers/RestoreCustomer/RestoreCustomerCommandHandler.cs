namespace ServiceProvider.Application.Customers.RestoreCustomer;

/// <summary>
/// Restores an archived Customer (Story 2.3, Design Note 2.3-T2). Idempotent: an active Customer is answered with its
/// card unchanged, and its version rises only on a real change. It never checks phones: the duplicate phone rule only warns.
/// </summary>
public sealed class RestoreCustomerCommandHandler(ICustomerRepository repository)
{
    public Task<CustomerChangeResult> HandleAsync(RestoreCustomerCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        return CustomerStateChange.ApplyAsync(repository, command.CustomerId, customer => customer.Restore(), cancellationToken);
    }
}