namespace ServiceProvider.Application.Customers.CreateCustomer;

/// <param name="Card">The new card as typed. The owner is the signed-in Provider, never a value from the request.</param>
public sealed record CreateCustomerCommand(CustomerCardInput Card);