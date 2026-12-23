namespace ServiceProvider.Application.Customers.DeleteCustomer;

/// <summary>
/// Deletes an active Customer of the signed-in Provider who has no Jobs (Story 2.3, Design Note 2.3-T6); an archived one is
/// never deleted. The delete is one statement with the rules in it; only when it deleted nothing is the Customer looked up, to
/// tell a missing one (or another Provider's) from one with a Job or archived.
/// </summary>
public sealed class DeleteCustomerCommandHandler(ICustomerRepository repository)
{
    public async Task<CustomerDeleteStatus> HandleAsync(DeleteCustomerCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        if (await repository.DeleteWithoutJobsAsync(command.CustomerId, cancellationToken))
        {
            return CustomerDeleteStatus.Deleted;
        }

        return await repository.FindAsync(command.CustomerId, cancellationToken) is null
            ? CustomerDeleteStatus.NotFound
            : CustomerDeleteStatus.CannotBeDeleted;
    }
}