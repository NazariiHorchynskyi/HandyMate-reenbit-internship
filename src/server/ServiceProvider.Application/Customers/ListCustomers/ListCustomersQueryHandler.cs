namespace ServiceProvider.Application.Customers.ListCustomers;

/// <summary>
/// Lists the signed-in Provider's active or archived Customers with the archived count (Stories 2.2 and 2.3, Design
/// Notes 2.2-T2 and 2.3-T5). The isolation filter in Infrastructure limits the read to the current Provider. Nothing is
/// logged: the rows are personal data.
/// </summary>
public sealed class ListCustomersQueryHandler(ICustomerListReader reader)
{
    /// <returns>The rows ordered by name and then by id (empty when there are none) and the archived count.</returns>
    public Task<CustomerList> HandleAsync(ListCustomersQuery query, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(query);

        return reader.ListAsync(query.Archived, cancellationToken);
    }
}