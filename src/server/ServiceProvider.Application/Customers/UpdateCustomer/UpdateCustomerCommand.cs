namespace ServiceProvider.Application.Customers.UpdateCustomer;

/// <param name="CustomerId">The Customer to change; only the signed-in Provider's own Customers are found.</param>
/// <param name="Card">The whole card as typed; a field left empty is cleared, and the lists are replaced.</param>
/// <param name="Version">The <see cref="Domain.Customers.Customer.Version"/> the client read.</param>
/// <param name="SaveAnyway">Save although another Customer of the Provider has one of the phones (Design Note 2.1-T3).</param>
public sealed record UpdateCustomerCommand(Guid CustomerId, CustomerCardInput Card, int Version, bool SaveAnyway = false);