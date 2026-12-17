namespace ServiceProvider.Application.Customers.DeleteCustomer;

/// <summary>Deletes a Customer of the signed-in Provider who has no Jobs (Story 2.3, Design Note 2.3-T6). A stub: it deletes nothing yet.</summary>
public sealed class DeleteCustomerCommandHandler(ICustomerRepository repository)
{
    public async Task<CustomerDeleteStatus> HandleAsync(DeleteCustomerCommand command, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(command);

        return await repository.DeleteWithoutJobsAsync(command.CustomerId, cancellationToken)
            ? CustomerDeleteStatus.Deleted
            : CustomerDeleteStatus.NotFound;
    }
}