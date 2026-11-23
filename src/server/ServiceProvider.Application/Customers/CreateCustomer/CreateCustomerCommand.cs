namespace ServiceProvider.Application.Customers.CreateCustomer;

/// <param name="Card">The new card as typed. The owner is the signed-in Provider, never a value from the request.</param>
/// <param name="SaveAnyway">Save although another Customer of the Provider has one of the phones (Design Note 2.1-T3).</param>
public sealed record CreateCustomerCommand(CustomerCardInput Card, bool SaveAnyway = false);