namespace ServiceProvider.Application.Customers.ListCustomers;

/// <summary>
/// Lists the signed-in Provider's Customers (Story 2.2, Design Note 2.2-T2). The isolation filter in Infrastructure
/// limits the read to the current Provider. Nothing is logged: the rows are personal data.
/// </summary>
public sealed class ListCustomersQueryHandler(ICustomerListReader reader)
{
    /// <returns>The rows ordered by name and then by id; empty when the Provider has no Customers.</returns>
    public Task<IReadOnlyList<CustomerListItem>> HandleAsync(ListCustomersQuery query, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(query);

        return reader.ListAsync(cancellationToken);
    }
}