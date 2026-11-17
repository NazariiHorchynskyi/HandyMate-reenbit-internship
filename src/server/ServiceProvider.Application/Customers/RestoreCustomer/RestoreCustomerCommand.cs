namespace ServiceProvider.Application.Customers.RestoreCustomer;

/// <param name="CustomerId">The Customer to restore; only the signed-in Provider's own Customers are found.</param>
public sealed record RestoreCustomerCommand(Guid CustomerId);