namespace ServiceProvider.Application.Customers.GetCustomer;

/// <param name="CustomerId">The Customer to read; only the signed-in Provider's own Customers are found.</param>
public sealed record GetCustomerQuery(Guid CustomerId);