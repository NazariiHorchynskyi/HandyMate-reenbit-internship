namespace ServiceProvider.Application.Customers.ArchiveCustomer;

/// <summary>
/// Archives a Customer (Story 2.3, Design Note 2.3-T2). Idempotent: an archived Customer is answered with its card
/// unchanged, and its version rises only on a real change. There is no request version, so a repeat never conflicts.
/// </summary>
public sealed class ArchiveCustomerCommandHandler(ICustomerRepository repository, TimeProvider timeProvider)
{
    public Task<CustomerChangeResult> HandleAsync(ArchiveCustomerCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        var utcNow = timeProvider.GetUtcNow();
        return CustomerStateChange.ApplyAsync(repository, command.CustomerId, customer => customer.Archive(utcNow), cancellationToken);
    }
}