namespace ServiceProvider.Application.Customers.ArchiveCustomer;

/// <param name="CustomerId">The Customer to archive; only the signed-in Provider's own Customers are found.</param>
public sealed record ArchiveCustomerCommand(Guid CustomerId);