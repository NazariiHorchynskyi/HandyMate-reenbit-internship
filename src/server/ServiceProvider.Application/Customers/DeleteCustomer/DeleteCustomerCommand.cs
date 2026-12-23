namespace ServiceProvider.Application.Customers.DeleteCustomer;

/// <param name="CustomerId">
/// The Customer to delete; only the signed-in Provider's own Customers are found. There is no version: only a Job or an archive
/// stops the delete, never a change of the details (Design Note 2.3-T6).
/// </param>
public sealed record DeleteCustomerCommand(Guid CustomerId);